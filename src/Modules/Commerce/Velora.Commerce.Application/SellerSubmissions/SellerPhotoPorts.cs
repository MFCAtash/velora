namespace Velora.Commerce.Application.SellerSubmissions;

/// <summary>Decoded and re-encoded private photo (metadata/EXIF stripped, WebP).</summary>
public sealed record SellerPhotoProcessingResult(byte[] WebpBytes, int Width, int Height);

/// <summary>
/// Commerce-owned image processing port for seller photos (I-20). Deliberately independent of
/// Catalog's media pipeline (no Commerce -> Catalog dependency): implementations must accept
/// only JPEG/PNG/WebP, reject corrupt or unsupported bytes and strip EXIF/GPS metadata on output.
/// </summary>
public interface ISellerPhotoProcessor
{
    /// <summary>Returns the processed WebP, or <c>null</c> when the bytes are not a supported image.</summary>
    SellerPhotoProcessingResult? Process(byte[] bytes);
}

/// <summary>
/// Private binary storage port for processed seller photos. References are opaque and are only
/// served through authorized endpoints (never a public URL or CDN path).
/// </summary>
public interface ISellerPhotoStore
{
    Task<string> SaveAsync(byte[] webpBytes, CancellationToken cancellationToken = default);

    Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default);

    Task DeleteAsync(string file, CancellationToken cancellationToken = default);
}
