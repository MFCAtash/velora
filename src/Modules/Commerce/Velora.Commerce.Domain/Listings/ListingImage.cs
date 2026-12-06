using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Listings;

/// <summary>
/// A media reference attached to a listing. The binary asset is owned by the
/// Media module; this entity only stores the reference and provenance flags.
/// </summary>
public sealed class ListingImage : Entity<Guid>
{
    private ListingImage()
    {
    }

    private ListingImage(
        Guid id,
        string file,
        string originalName,
        string angle,
        string source,
        string license,
        bool verified,
        string? verifiedBy)
        : base(id)
    {
        File = file;
        OriginalName = originalName;
        Angle = angle;
        Source = source;
        License = license;
        Verified = verified;
        VerifiedBy = verifiedBy;
    }

    public string File { get; private set; } = string.Empty;

    public string OriginalName { get; private set; } = string.Empty;

    /// <summary>Camera angle, or the honest value <c>unreviewed</c>.</summary>
    public string Angle { get; private set; } = "unreviewed";

    public string Source { get; private set; } = "user-supplied";

    public string License { get; private set; } = "not-required";

    /// <summary>True only after a human reviewed the image (the model cannot see pixels).</summary>
    public bool Verified { get; private set; }

    public string? VerifiedBy { get; private set; }

    public static ListingImage Create(
        string? file,
        string? originalName,
        string? angle,
        string? source,
        string? license,
        bool verified = false,
        string? verifiedBy = null)
    {
        if (string.IsNullOrWhiteSpace(file))
        {
            throw new DomainException("listing.image.file_required", "An image reference requires a file path.");
        }

        if (string.IsNullOrWhiteSpace(originalName))
        {
            throw new DomainException("listing.image.name_required", "An image reference requires an original file name.");
        }

        return new ListingImage(
            Guid.CreateVersion7(),
            file.Trim(),
            originalName.Trim(),
            string.IsNullOrWhiteSpace(angle) ? "unreviewed" : angle.Trim(),
            string.IsNullOrWhiteSpace(source) ? "user-supplied" : source.Trim(),
            string.IsNullOrWhiteSpace(license) ? "not-required" : license.Trim(),
            verified,
            verified ? verifiedBy : null);
    }
}
