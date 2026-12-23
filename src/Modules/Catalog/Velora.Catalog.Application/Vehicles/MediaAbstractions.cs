namespace Velora.Catalog.Application.Vehicles;

/// <summary>Outcome of a media malware scan (B-06). Unavailable is never treated as clean.</summary>
public enum MediaScanOutcome
{
    Clean,
    Infected,
    Unavailable,
}

public sealed record MediaScanResult(MediaScanOutcome Outcome, string Detail);

/// <summary>Malware scanner port. Production implementation talks to ClamAV; optional in dev.</summary>
public interface IMediaScanner
{
    Task<MediaScanResult> ScanAsync(byte[] bytes, string fileName, CancellationToken cancellationToken = default);
}

public sealed record MediaProbeResult(string ContentType, string Extension, int Width, int Height);

public sealed record ProcessedMediaResult(byte[] WebPBytes, int Width, int Height);

/// <summary>Image decoding/resizing port (B-06). Implementations must reject corrupt inputs.</summary>
public interface IMediaImageProcessor
{
    /// <returns>Probe metadata, or <c>null</c> when the bytes are not a decodable supported image.</returns>
    MediaProbeResult? Probe(byte[] bytes);

    /// <summary>Resizes to at most the configured bounds and encodes WebP.</summary>
    Task<ProcessedMediaResult> ProcessAsync(byte[] bytes, CancellationToken cancellationToken = default);
}

/// <summary>
/// Binary storage port for uploads (B-06). Paths are store-relative
/// (<c>quarantine/…</c> / <c>processed/…</c>); production uses S3/CloudFront behind the
/// same port without changing callers.
/// </summary>
public interface IMediaFileStore
{
    Task<string> SaveQuarantineAsync(byte[] bytes, string extension, CancellationToken cancellationToken = default);

    Task<string> SaveProcessedAsync(byte[] webpBytes, CancellationToken cancellationToken = default);

    /// <summary>Public URL stored on the media row for a processed derivative.</summary>
    string GetProcessedPublicUrl(string storedName);

    /// <summary>Reads a stored file by its <c>/media/…</c> public path or store-relative path.</summary>
    Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default);

    Task DeleteAsync(string file, CancellationToken cancellationToken = default);
}
