using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Text;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// Minimal path-style S3 HTTP endpoint for integration tests. It stores objects in memory and
/// lets the real AWS SDK sign and send requests over loopback without Docker/MinIO/AWS.
/// </summary>
public sealed class FakeS3Server : IAsyncDisposable
{
    private readonly HttpListener _listener = new();
    private readonly CancellationTokenSource _cts = new();
    private readonly Task _loop;

    public FakeS3Server()
    {
        using var probe = new TcpListener(IPAddress.Loopback, 0);
        probe.Start();
        var port = ((IPEndPoint)probe.LocalEndpoint).Port;
        probe.Stop();

        BaseUrl = $"http://127.0.0.1:{port}";
        _listener.Prefixes.Add($"{BaseUrl}/");
        _listener.Start();
        _loop = Task.Run(AcceptLoopAsync);
    }

    public string BaseUrl { get; }

    public ConcurrentDictionary<string, StoredS3Object> Objects { get; } = new();

    public static string Key(string bucket, string key) => $"/{bucket}/{key}";

    private async Task AcceptLoopAsync()
    {
        while (!_cts.IsCancellationRequested)
        {
            HttpListenerContext context;
            try
            {
                context = await _listener.GetContextAsync().WaitAsync(_cts.Token);
            }
            catch (Exception ex) when (ex is OperationCanceledException or HttpListenerException or ObjectDisposedException)
            {
                break;
            }

            _ = Task.Run(() => HandleAsync(context));
        }
    }

    private async Task HandleAsync(HttpListenerContext context)
    {
        var path = context.Request.Url!.AbsolutePath;
        var request = context.Request;
        var response = context.Response;

        try
        {
            switch (request.HttpMethod)
            {
                case "PUT":
                    {
                        using var memory = new MemoryStream();
                        await request.InputStream.CopyToAsync(memory);
                        Objects[path] = new StoredS3Object(
                            memory.ToArray(),
                            request.ContentType ?? string.Empty,
                            request.Headers["Cache-Control"] ?? string.Empty);
                        response.StatusCode = 200;
                        response.Headers["ETag"] = "\"fake-s3-etag\"";
                        break;
                    }
                case "GET":
                case "HEAD":
                    {
                        if (!Objects.TryGetValue(path, out var stored))
                        {
                            await WriteNotFoundAsync(response, path);
                            return;
                        }

                        response.StatusCode = 200;
                        response.ContentType = stored.ContentType;
                        response.Headers["Cache-Control"] = stored.CacheControl;
                        response.Headers["ETag"] = "\"fake-s3-etag\"";
                        response.ContentLength64 = stored.Body.Length;
                        if (request.HttpMethod == "GET")
                        {
                            await response.OutputStream.WriteAsync(stored.Body);
                        }

                        break;
                    }
                case "DELETE":
                    {
                        Objects.TryRemove(path, out _);
                        response.StatusCode = 204;
                        break;
                    }
                default:
                    response.StatusCode = 405;
                    break;
            }
        }
        finally
        {
            response.Close();
        }
    }

    private static async Task WriteNotFoundAsync(HttpListenerResponse response, string path)
    {
        var body = Encoding.UTF8.GetBytes(
            $"<?xml version=\"1.0\" encoding=\"UTF-8\"?><Error><Code>NoSuchKey</Code>" +
            $"<Message>The specified key does not exist.</Message><Key>{path}</Key></Error>");
        response.StatusCode = 404;
        response.ContentType = "application/xml";
        response.ContentLength64 = body.Length;
        await response.OutputStream.WriteAsync(body);
    }

    public async ValueTask DisposeAsync()
    {
        _cts.Cancel();
        _listener.Stop();
        _listener.Close();
        try
        {
            await _loop;
        }
        catch (OperationCanceledException)
        {
            // Expected during shutdown.
        }

        _cts.Dispose();
    }
}

public sealed record StoredS3Object(byte[] Body, string ContentType, string CacheControl);
