using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.SellerSubmissions;

/// <summary>
/// A processed, owner-scoped photo staged before the seller submits their offer (I-20).
/// The binary lives in private photo storage; this row only tracks the opaque reference and
/// metadata until a submission claims it. Unclaimed rows expire and are cleaned up.
/// </summary>
public sealed class SellerSubmissionPhotoUpload : Entity<Guid>
{
    private SellerSubmissionPhotoUpload()
    {
    }

    private SellerSubmissionPhotoUpload(
        Guid id,
        Guid ownerUserId,
        string file,
        string originalName,
        string contentType,
        long sizeBytes,
        int width,
        int height,
        DateTimeOffset now)
        : base(id)
    {
        OwnerUserId = ownerUserId;
        File = file;
        OriginalName = originalName;
        ContentType = contentType;
        SizeBytes = sizeBytes;
        Width = width;
        Height = height;
        CreatedAt = now;
    }

    public Guid OwnerUserId { get; private set; }

    /// <summary>Opaque storage reference (never a public URL).</summary>
    public string File { get; private set; } = string.Empty;

    public string OriginalName { get; private set; } = string.Empty;

    public string ContentType { get; private set; } = "image/webp";

    public long SizeBytes { get; private set; }

    public int Width { get; private set; }

    public int Height { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset? ClaimedAt { get; private set; }

    public Guid? SubmissionId { get; private set; }

    public bool IsClaimed => ClaimedAt is not null;

    public static SellerSubmissionPhotoUpload Create(
        Guid ownerUserId,
        string file,
        string originalName,
        string contentType,
        long sizeBytes,
        int width,
        int height,
        DateTimeOffset now)
    {
        if (ownerUserId == Guid.Empty)
        {
            throw new DomainException("seller_submission.owner_required", "A photo upload requires an owner.");
        }

        if (string.IsNullOrWhiteSpace(file))
        {
            throw new DomainException("seller_submission.photo.file_required", "A photo upload requires a stored file.");
        }

        if (string.IsNullOrWhiteSpace(originalName))
        {
            throw new DomainException("seller_submission.photo.name_required", "A photo upload requires a file name.");
        }

        if (sizeBytes <= 0 || width <= 0 || height <= 0)
        {
            throw new DomainException("seller_submission.photo.metadata_invalid", "Photo metadata is incomplete.");
        }

        return new SellerSubmissionPhotoUpload(
            Guid.CreateVersion7(),
            ownerUserId,
            file.Trim(),
            originalName.Trim(),
            string.IsNullOrWhiteSpace(contentType) ? "image/webp" : contentType.Trim().ToLowerInvariant(),
            sizeBytes,
            width,
            height,
            now);
    }

    /// <summary>Associates the staged photo with the submission that references it (at most once).</summary>
    public void Claim(Guid submissionId, DateTimeOffset now)
    {
        if (submissionId == Guid.Empty)
        {
            throw new DomainException("seller_submission.photo.submission_required", "A photo claim requires a submission.");
        }

        if (IsClaimed)
        {
            throw new DomainException("seller_submission.photo.already_claimed", "The staged photo was already used.");
        }

        SubmissionId = submissionId;
        ClaimedAt = now;
    }
}
