using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.SellerSubmissions;

/// <summary>
/// Private photo reference attached to a seller submission. The binary asset lives in private
/// photo storage (never public media); this entity only keeps the opaque reference and metadata.
/// </summary>
public sealed class SellerSubmissionPhoto : Entity<Guid>
{
    private SellerSubmissionPhoto()
    {
    }

    private SellerSubmissionPhoto(
        Guid id,
        Guid submissionId,
        string file,
        string originalName,
        string contentType,
        long sizeBytes,
        int width,
        int height,
        string slot,
        int sortOrder)
        : base(id)
    {
        SubmissionId = submissionId;
        File = file;
        OriginalName = originalName;
        ContentType = contentType;
        SizeBytes = sizeBytes;
        Width = width;
        Height = height;
        Slot = slot;
        SortOrder = sortOrder;
    }

    public Guid SubmissionId { get; private set; }

    /// <summary>Opaque storage reference (never a public URL).</summary>
    public string File { get; private set; } = string.Empty;

    public string OriginalName { get; private set; } = string.Empty;

    public string ContentType { get; private set; } = "image/webp";

    public long SizeBytes { get; private set; }

    public int Width { get; private set; }

    public int Height { get; private set; }

    /// <summary>Checklist slot: front, rear, side, interior, dashboard or other.</summary>
    public string Slot { get; private set; } = "other";

    /// <summary>Zero-based display order; index 0 is the cover photo.</summary>
    public int SortOrder { get; private set; }

    public static SellerSubmissionPhoto Create(
        Guid submissionId,
        string file,
        string originalName,
        string contentType,
        long sizeBytes,
        int width,
        int height,
        string slot,
        int sortOrder)
    {
        if (string.IsNullOrWhiteSpace(file))
        {
            throw new DomainException("seller_submission.photo.file_required", "A photo reference requires a stored file.");
        }

        if (string.IsNullOrWhiteSpace(originalName))
        {
            throw new DomainException("seller_submission.photo.name_required", "A photo requires an original file name.");
        }

        return new SellerSubmissionPhoto(
            Guid.CreateVersion7(),
            submissionId,
            file.Trim(),
            originalName.Trim(),
            contentType.Trim().ToLowerInvariant(),
            sizeBytes,
            width,
            height,
            SellerSubmissionPhotoSlots.Normalize(slot),
            sortOrder);
    }

    internal void SetSortOrder(int sortOrder) => SortOrder = sortOrder;
}
