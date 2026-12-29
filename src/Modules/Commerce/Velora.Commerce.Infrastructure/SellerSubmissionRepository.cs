using Microsoft.EntityFrameworkCore;
using Velora.Commerce.Application.SellerSubmissions;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

public sealed class SellerSubmissionRepository(CommerceDbContext dbContext) : ISellerSubmissionRepository
{
    public Task<SellerSubmission?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        Query().FirstOrDefaultAsync(submission => submission.Id == id, cancellationToken);

    public async Task<(IReadOnlyList<SellerSubmission> Items, long Total)> ListForOwnerAsync(
        Guid ownerUserId,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = Query().Where(submission => submission.OwnerUserId == ownerUserId);
        var total = await query.LongCountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(submission => submission.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);
        return (items, total);
    }

    public async Task<(IReadOnlyList<SellerSubmission> Items, long Total)> ListForStaffAsync(
        SellerSubmissionStatus? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = Query();
        if (status is not null)
        {
            query = query.Where(submission => submission.Status == status);
        }

        var total = await query.LongCountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(submission => submission.SubmittedAt)
            .ThenByDescending(submission => submission.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);
        return (items, total);
    }

    public async Task<IReadOnlyList<SellerSubmissionPhotoUpload>> GetUploadsAsync(
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken = default)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        return await dbContext.SellerSubmissionPhotoUploads
            .Where(upload => ids.Contains(upload.Id))
            .ToListAsync(cancellationToken);
    }

    public Task<int> CountUnclaimedUploadsAsync(Guid ownerUserId, CancellationToken cancellationToken = default) =>
        dbContext.SellerSubmissionPhotoUploads
            .CountAsync(upload => upload.OwnerUserId == ownerUserId && upload.ClaimedAt == null, cancellationToken);

    public async Task<IReadOnlyList<SellerSubmissionPhotoUpload>> ListExpiredUnclaimedUploadsAsync(
        DateTimeOffset createdBefore,
        int take,
        CancellationToken cancellationToken = default) =>
        await dbContext.SellerSubmissionPhotoUploads
            .Where(upload => upload.ClaimedAt == null && upload.CreatedAt < createdBefore)
            .OrderBy(upload => upload.CreatedAt)
            .Take(Math.Max(1, take))
            .ToListAsync(cancellationToken);

    public void Add(SellerSubmission submission) => dbContext.SellerSubmissions.Add(submission);

    public void AddUpload(SellerSubmissionPhotoUpload upload) =>
        dbContext.SellerSubmissionPhotoUploads.Add(upload);

    public void RemoveUpload(SellerSubmissionPhotoUpload upload) =>
        dbContext.SellerSubmissionPhotoUploads.Remove(upload);

    private IQueryable<SellerSubmission> Query() =>
        dbContext.SellerSubmissions.Include(submission => submission.Photos);
}
