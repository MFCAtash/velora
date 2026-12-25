using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Text;
using Amazon.Runtime;
using Microsoft.Extensions.Configuration;
using Velora.Catalog.Infrastructure;

namespace Velora.UnitTests.Catalog;

public sealed class S3MediaStorageTests
{
    private static S3MediaOptions Options(FakeS3Server server, string prefix = "") => new()
    {
        Bucket = "velora-test-media",
        Region = "eu-central-1",
        ServiceUrl = server.BaseUrl,
        ForcePathStyle = true,
        Prefix = prefix,
        PublicBaseUrl = $"{server.BaseUrl}/velora-test-media",
    };

    private static S3MediaFileStore CreateStore(FakeS3Server server, string prefix = "")
    {
        var options = Options(server, prefix);
        var client = S3MediaClientFactory.Create(options, new BasicAWSCredentials("test-key", "test-secret"));
        return new S3MediaFileStore(client, options);
    }

    [Fact]
    public async Task Saves_quarantine_and_processed_under_separate_keys_with_safe_metadata()
    {
        await using var server = new FakeS3Server();
        var store = CreateStore(server, "tenant-a");

        var quarantineName = await store.SaveQuarantineAsync([1, 2, 3, 4], ".png");
        var processedName = await store.SaveProcessedAsync([9, 8, 7, 6]);

        Assert.EndsWith(".png", quarantineName, StringComparison.Ordinal);
        Assert.EndsWith(".webp", processedName, StringComparison.Ordinal);

        var quarantineKey = $"/velora-test-media/tenant-a/quarantine/{quarantineName}";
        var processedKey = $"/velora-test-media/tenant-a/processed/{processedName}";
        Assert.Equal(new byte[] { 1, 2, 3, 4 }, server.Objects[quarantineKey].Body);
        Assert.Equal(new byte[] { 9, 8, 7, 6 }, server.Objects[processedKey].Body);

        Assert.Equal("image/png", server.Objects[quarantineKey].ContentType);
        Assert.Equal("private, no-store", server.Objects[quarantineKey].CacheControl);
        Assert.Equal("image/webp", server.Objects[processedKey].ContentType);
        Assert.Contains("immutable", server.Objects[processedKey].CacheControl, StringComparison.Ordinal);
        Assert.Equal(
            $"{server.BaseUrl}/velora-test-media/tenant-a/processed/{processedName}",
            store.GetProcessedPublicUrl(processedName));
    }

    [Fact]
    public async Task Reads_media_urls_and_store_relative_paths_but_rejects_traversal()
    {
        await using var server = new FakeS3Server();
        var store = CreateStore(server);

        var name = await store.SaveQuarantineAsync([4, 3, 2, 1], ".jpg");

        Assert.Equal(new byte[] { 4, 3, 2, 1 }, await store.ReadAsync($"/media/quarantine/{name}"));
        Assert.Equal(new byte[] { 4, 3, 2, 1 }, await store.ReadAsync($"quarantine/{name}"));
        Assert.Null(await store.ReadAsync("/media/quarantine/does-not-exist.jpg"));
        Assert.Null(await store.ReadAsync("/media/quarantine/../secret.jpg"));
        Assert.Null(await store.ReadAsync("https://example.test/quarantine/x.jpg"));
    }

    [Fact]
    public async Task Delete_removes_the_object_and_is_idempotent()
    {
        await using var server = new FakeS3Server();
        var store = CreateStore(server);

        var name = await store.SaveProcessedAsync([1, 2, 3]);
        var key = $"/velora-test-media/processed/{name}";
        Assert.True(server.Objects.ContainsKey(key));

        await store.DeleteAsync($"/media/processed/{name}");
        Assert.False(server.Objects.ContainsKey(key));

        await store.DeleteAsync($"/media/processed/{name}");
        await store.DeleteAsync("/media/processed/../outside.webp");
        Assert.Null(await store.ReadAsync($"/media/processed/{name}"));
    }

    [Fact]
    public async Task Rejects_empty_content_and_unsupported_extensions()
    {
        await using var server = new FakeS3Server();
        var store = CreateStore(server);

        await Assert.ThrowsAsync<ArgumentException>(() => store.SaveQuarantineAsync([], ".png"));
        await Assert.ThrowsAsync<ArgumentException>(() => store.SaveQuarantineAsync([1], ".gif"));
        await Assert.ThrowsAsync<ArgumentException>(() => store.SaveProcessedAsync([]));
        Assert.Equal(0, server.RequestCount);
    }

    [Fact]
    public void Options_validate_bucket_region_prefix_urls_and_are_read_from_configuration()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Media:S3:Bucket"] = "velora-media-bucket",
                ["Media:S3:Region"] = "eu-central-1",
                ["Media:S3:ServiceUrl"] = "http://127.0.0.1:9000",
                ["Media:S3:ForcePathStyle"] = "true",
                ["Media:S3:Prefix"] = "tenant-a/media",
                ["Media:S3:PublicBaseUrl"] = "https://d111111abcdef8.cloudfront.net/",
            })
            .Build();

        var options = S3MediaOptions.FromConfiguration(config);
        Assert.Empty(options.Validate());
        Assert.Equal("tenant-a/media", options.Prefix);
        Assert.Equal("https://d111111abcdef8.cloudfront.net", options.PublicBaseUrl);
        Assert.True(options.ForcePathStyle);

        Assert.NotEmpty(new S3MediaOptions { Bucket = "Bad_Bucket", Region = "EU", PublicBaseUrl = "/media" }.Validate());
        Assert.NotEmpty(new S3MediaOptions
        {
            Bucket = "velora-media-bucket",
            Region = "eu-central-1",
            ServiceUrl = "ftp://example.test",
            Prefix = "../escape",
            PublicBaseUrl = "https://cdn.example.test",
        }.Validate());
    }

    [Fact]
    public void Provider_defaults_to_local_and_rejects_unknown_values()
    {
        Assert.Equal(MediaStorageProvider.Local, MediaStorage.ResolveProvider(new ConfigurationBuilder().Build()));
        Assert.Equal(MediaStorageProvider.Local, MediaStorage.ResolveProvider(BuildConfig(("Media:Provider", "local"))));
        Assert.Equal(MediaStorageProvider.S3, MediaStorage.ResolveProvider(BuildConfig(("Media:Provider", "s3"))));
        Assert.Throws<InvalidOperationException>(() =>
            MediaStorage.ResolveProvider(BuildConfig(("Media:Provider", "AzureBlob"))));
    }

    [Fact]
    public async Task Local_store_keeps_relative_processed_urls_and_read_delete_contract()
    {
        var root = Path.Combine(Path.GetTempPath(), "velora-media-unit", Guid.NewGuid().ToString("N"));
        try
        {
            var configuration = BuildConfig(("Media:StorePath", root));
            var store = new LocalMediaFileStore(configuration);

            var quarantineName = await store.SaveQuarantineAsync([1, 2], ".png");
            var processedName = await store.SaveProcessedAsync([3, 4, 5]);

            Assert.Equal($"/media/processed/{processedName}", store.GetProcessedPublicUrl(processedName));
            Assert.Equal(new byte[] { 1, 2 }, await store.ReadAsync($"/media/quarantine/{quarantineName}"));
            Assert.Equal(new byte[] { 3, 4, 5 }, await store.ReadAsync($"processed/{processedName}"));
            Assert.Null(await store.ReadAsync("/media/processed/../escape.webp"));

            await store.DeleteAsync($"/media/processed/{processedName}");
            Assert.Null(await store.ReadAsync($"/media/processed/{processedName}"));
        }
        finally
        {
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    private static IConfiguration BuildConfig(params (string Key, string? Value)[] values) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value)))
            .Build();

    private sealed record StoredObject(byte[] Body, string ContentType, string CacheControl);

    /// <summary>
    /// Minimal path-style S3 HTTP endpoint. It runs the real AWS SDK request/signing pipeline
    /// over loopback so the adapter can be verified without Docker, MinIO or AWS credentials.
    /// </summary>
    private sealed class FakeS3Server : IAsyncDisposable
    {
        private readonly HttpListener _listener = new();
        private readonly CancellationTokenSource _cts = new();
        private readonly Task _loop;
        private int _requestCount;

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

        public ConcurrentDictionary<string, StoredObject> Objects { get; } = new();

        public int RequestCount => Volatile.Read(ref _requestCount);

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
            Interlocked.Increment(ref _requestCount);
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
                            Objects[path] = new StoredObject(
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
}
