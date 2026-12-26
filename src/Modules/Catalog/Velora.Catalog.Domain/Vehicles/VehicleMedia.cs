namespace Velora.Catalog.Domain.Vehicles;

/// <summary>Lifecycle of a media record (B-06). Imported references stay <see cref="Referenced"/>.</summary>
public enum MediaStatus
{
    Referenced = 0,
    Quarantined = 1,
    Processed = 2,
    Rejected = 3,
}

/// <summary>
/// Media reference. The generator cannot inspect pixels, so <see cref="Verified"/>
/// is honest (<c>false</c> until a human reviews it). No re-hosting for imported rows;
/// <see cref="File"/> points at <c>/media/...</c> or an external URL. Uploaded files start
/// <see cref="MediaStatus.Quarantined"/> and only become visible after scanning/processing (B-06).
/// </summary>
public sealed class VehicleMedia
{
    public VehicleMedia()
    {
    }

    public VehicleMedia(
        string vehicleId,
        string type,
        string? angle,
        string file,
        string alt,
        string? credit,
        string? license,
        string? sourceUrl,
        bool verified,
        string? verifiedBy)
    {
        VehicleId = vehicleId;
        Type = type;
        Angle = angle;
        File = file;
        Alt = alt;
        Credit = credit;
        License = license;
        SourceUrl = sourceUrl;
        Verified = verified;
        VerifiedBy = verifiedBy;
    }

    public long Id { get; private set; }

    public string VehicleId { get; private set; } = string.Empty;

    public string Type { get; private set; } = "image";

    /// <summary>Honest angle; <c>unreviewed</c> when unknown. Never invented.</summary>
    public string? Angle { get; private set; }

    public string File { get; private set; } = string.Empty;

    public string Alt { get; private set; } = string.Empty;

    public string? Credit { get; private set; }

    public string? License { get; private set; }

    public string? SourceUrl { get; private set; }

    public bool Verified { get; private set; }

    public string? VerifiedBy { get; private set; }

    public MediaStatus Status { get; private set; } = MediaStatus.Referenced;

    public string? ContentType { get; private set; }

    public long? SizeBytes { get; private set; }

    public int? Width { get; private set; }

    public int? Height { get; private set; }

    public string? OriginalFileName { get; private set; }

    public string? ChecksumSha256 { get; private set; }

    public DateTimeOffset? LicenseExpiresAt { get; private set; }

    /// <summary>Dominant colour extracted server-side (#RRGGBB), F5B. Null for referenced rows.</summary>
    public string? AccentColor { get; private set; }

    /// <summary>BlurHash placeholder for progressive loading (F5B). Null for referenced rows.</summary>
    public string? Blurhash { get; private set; }

    /// <summary>Responsive derivative URLs as JSON: <c>{ thumb, card, hero }</c> (F5B).</summary>
    public string VariantsJson { get; private set; } = "{}";

    /// <summary>True when served derivatives were re-encoded with EXIF/GPS metadata stripped (F5B).</summary>
    public bool ExifRemoved { get; private set; }

    /// <summary>Creates an uploaded media record in quarantine (B-06). Never verified by upload alone.</summary>
    public static VehicleMedia ForUpload(
        string vehicleId,
        string file,
        string alt,
        string? angle,
        string? credit,
        string? license,
        string? sourceUrl,
        DateTimeOffset? licenseExpiresAt,
        string contentType,
        long sizeBytes,
        int width,
        int height,
        string originalFileName,
        string checksumSha256)
    {
        return new VehicleMedia(
            vehicleId, "image", angle, file, alt, credit, license, sourceUrl, verified: false, verifiedBy: null)
        {
            Status = MediaStatus.Quarantined,
            ContentType = contentType,
            SizeBytes = sizeBytes,
            Width = width,
            Height = height,
            OriginalFileName = originalFileName,
            ChecksumSha256 = checksumSha256,
            LicenseExpiresAt = licenseExpiresAt,
        };
    }

    /// <summary>Marks a quarantined upload as scanned-clean and processed; the file now points at the served derivative.</summary>
    public void MarkProcessed(string processedFile, int width, int height) =>
        MarkProcessed(processedFile, width, height, null, null, "{}", false);

    /// <summary>Marks processed with F5B metadata: variants, accent colour, BlurHash and EXIF stripping.</summary>
    public void MarkProcessed(
        string processedFile,
        int width,
        int height,
        string? accentColor,
        string? blurhash,
        string variantsJson,
        bool exifRemoved)
    {
        File = processedFile;
        Width = width;
        Height = height;
        AccentColor = accentColor;
        Blurhash = blurhash;
        VariantsJson = string.IsNullOrWhiteSpace(variantsJson) ? "{}" : variantsJson;
        ExifRemoved = exifRemoved;
        Status = MediaStatus.Processed;
    }

    /// <summary>Marks a quarantined upload as rejected (e.g. scanner found malware). It is never served.</summary>
    public void MarkRejected() => Status = MediaStatus.Rejected;
}
