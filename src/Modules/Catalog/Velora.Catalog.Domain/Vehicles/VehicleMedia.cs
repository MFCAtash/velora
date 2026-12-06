namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// Media reference. The generator cannot inspect pixels, so <see cref="Verified"/>
/// is honest (<c>false</c> until a human reviews it). No re-hosting; <see cref="File"/>
/// points at <c>/media/...</c> or an external URL.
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
}
