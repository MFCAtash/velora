using Velora.Catalog.Application.Vehicles;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>Deterministic media scanner for B-06 tests: clean / infected / unavailable.</summary>
public sealed class TestMediaScanner(string mode) : IMediaScanner
{
    public Task<MediaScanResult> ScanAsync(byte[] bytes, string fileName, CancellationToken cancellationToken = default) =>
        Task.FromResult(mode.ToLowerInvariant() switch
        {
            "clean" => new MediaScanResult(MediaScanOutcome.Clean, "stream: OK"),
            "infected" => new MediaScanResult(MediaScanOutcome.Infected, "stream: Eicar-Test-Signature FOUND"),
            _ => new MediaScanResult(MediaScanOutcome.Unavailable, "Test scanner unavailable."),
        });
}
