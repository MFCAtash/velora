using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

public interface ISellerSubmissionRepository
{
    Task<SellerSubmission?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<SellerSubmission> Items, long Total)> ListForOwnerAsync(
        Guid ownerUserId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<SellerSubmission> Items, long Total)> ListForStaffAsync(
        SellerSubmissionStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<SellerSubmissionPhotoUpload>> GetUploadsAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken = default);

    Task<int> CountUnclaimedUploadsAsync(Guid ownerUserId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<SellerSubmissionPhotoUpload>> ListExpiredUnclaimedUploadsAsync(
        DateTimeOffset createdBefore,
        int take,
        CancellationToken cancellationToken = default);

    void Add(SellerSubmission submission);

    void AddUpload(SellerSubmissionPhotoUpload upload);

    void RemoveUpload(SellerSubmissionPhotoUpload upload);
}

/// <summary>Limits and TTLs for staged seller photos (I-20).</summary>
public static class SellerPhotoLimits
{
    /// <summary>Maximum accepted upload size before processing (10 MB).</summary>
    public const long MaxUploadBytes = 10 * 1024 * 1024;

    /// <summary>Maximum unclaimed staged photos a single owner may hold at once.</summary>
    public const int MaxUnclaimedPerOwner = MaxPhotosPerSubmission * 2;

    /// <summary>Mirrors the domain maximum (12 photos per submission).</summary>
    public const int MaxPhotosPerSubmission = 12;

    /// <summary>How long an unclaimed staged photo survives before cleanup.</summary>
    public static readonly TimeSpan UnclaimedLifetime = TimeSpan.FromHours(24);
}
