using System.Net.Sockets;
using System.Text;
using Microsoft.Extensions.Configuration;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// ClamAV INSTREAM scanner (B-06). When not configured or unreachable the result is
/// <see cref="MediaScanOutcome.Unavailable"/> — never silently clean.
/// </summary>
public sealed class ClamAvMediaScanner(IConfiguration configuration) : IMediaScanner
{
    private const int DefaultPort = 3310;
    private const int ChunkSize = 8192;
    private static readonly TimeSpan ScanTimeout = TimeSpan.FromSeconds(30);

    public async Task<MediaScanResult> ScanAsync(
        byte[] bytes,
        string fileName,
        CancellationToken cancellationToken = default)
    {
        var host = configuration["Media:ClamAvHost"];
        if (string.IsNullOrWhiteSpace(host))
        {
            return new MediaScanResult(
                MediaScanOutcome.Unavailable,
                "ClamAV is not configured (Media:ClamAvHost).");
        }

        var port = int.TryParse(configuration["Media:ClamAvPort"], out var parsedPort) && parsedPort > 0
            ? parsedPort
            : DefaultPort;

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(ScanTimeout);

        try
        {
            using var client = new TcpClient();
            await client.ConnectAsync(host.Trim(), port, timeout.Token);
            await using var stream = client.GetStream();

            var header = Encoding.ASCII.GetBytes("zINSTREAM\0");
            await stream.WriteAsync(header, timeout.Token);

            var offset = 0;
            while (offset < bytes.Length)
            {
                var chunkLength = Math.Min(ChunkSize, bytes.Length - offset);
                var lengthBytes = BitConverter.GetBytes(chunkLength);
                await stream.WriteAsync(lengthBytes, timeout.Token);
                await stream.WriteAsync(bytes.AsMemory(offset, chunkLength), timeout.Token);
                offset += chunkLength;
            }

            await stream.WriteAsync(BitConverter.GetBytes(0), timeout.Token);
            await stream.FlushAsync(timeout.Token);

            var response = await ReadLineAsync(stream, timeout.Token);
            if (response.Contains("FOUND", StringComparison.OrdinalIgnoreCase))
            {
                return new MediaScanResult(MediaScanOutcome.Infected, response.Trim());
            }

            if (response.Contains("OK", StringComparison.OrdinalIgnoreCase))
            {
                return new MediaScanResult(MediaScanOutcome.Clean, response.Trim());
            }

            return new MediaScanResult(MediaScanOutcome.Unavailable, $"Unexpected ClamAV response: {response.Trim()}");
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return new MediaScanResult(MediaScanOutcome.Unavailable, "ClamAV scan timed out.");
        }
        catch (Exception ex) when (ex is SocketException or IOException or InvalidOperationException)
        {
            return new MediaScanResult(MediaScanOutcome.Unavailable, $"ClamAV unavailable: {ex.Message}");
        }
    }

    private static async Task<string> ReadLineAsync(NetworkStream stream, CancellationToken cancellationToken)
    {
        var buffer = new byte[1024];
        var builder = new StringBuilder();
        while (builder.Length < 1024)
        {
            var read = await stream.ReadAsync(buffer, cancellationToken);
            if (read == 0)
            {
                break;
            }

            builder.Append(Encoding.ASCII.GetString(buffer, 0, read));
            if (builder.ToString().Contains('\n'))
            {
                break;
            }
        }

        return builder.ToString();
    }
}
