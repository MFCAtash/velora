using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

public sealed record GetSellerSubmissionQuery(Guid Id, Guid? CallerUserId, bool IsStaff)
    : IQuery<Result<SellerSubmissionDto>>;

public sealed record ListMySellerSubmissionsQuery(Guid OwnerUserId, int Page, int PageSize)
    : IQuery<Result<PagedResult<SellerSubmissionSummaryDto>>>;

public sealed record ListStaffSellerSubmissionsQuery(SellerSubmissionStatus? Status, int Page, int PageSize)
    : IQuery<Result<PagedResult<SellerSubmissionSummaryDto>>>;

public sealed record GetSellerSubmissionPhotoQuery(Guid SubmissionId, Guid PhotoId, Guid? CallerUserId, bool IsStaff)
    : IQuery<Result<SellerPhotoContent>>;

public sealed class GetSellerSubmissionHandler(ISellerSubmissionRepository repository)
    : IQueryHandler<GetSellerSubmissionQuery, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        GetSellerSubmissionQuery query,
        CancellationToken cancellationToken = default)
    {
        var submission = await repository.GetByIdAsync(query.Id, cancellationToken);
        return submission is null || !SellerSubmissionVisibility.CanRead(submission, query.CallerUserId, query.IsStaff)
            ? Result.Failure<SellerSubmissionDto>(SellerSubmissionErrors.NotFound())
            : Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}

public sealed class ListSellerSubmissionsHandler(ISellerSubmissionRepository repository)
    : IQueryHandler<ListMySellerSubmissionsQuery, Result<PagedResult<SellerSubmissionSummaryDto>>>,
      IQueryHandler<ListStaffSellerSubmissionsQuery, Result<PagedResult<SellerSubmissionSummaryDto>>>
{
    public async Task<Result<PagedResult<SellerSubmissionSummaryDto>>> HandleAsync(
        ListMySellerSubmissionsQuery query,
        CancellationToken cancellationToken = default)
    {
        if (query.OwnerUserId == Guid.Empty)
        {
            return Result.Failure<PagedResult<SellerSubmissionSummaryDto>>(Error.Validation(
                "seller_submission.owner_required",
                "An authenticated owner is required."));
        }

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);
        var (items, total) = await repository.ListForOwnerAsync(query.OwnerUserId, page, pageSize, cancellationToken);
        return Result.Success(new PagedResult<SellerSubmissionSummaryDto>(
            items.Select(SellerSubmissionSummaryDto.FromDomain).ToList(),
            page,
            pageSize,
            total));
    }

    public async Task<Result<PagedResult<SellerSubmissionSummaryDto>>> HandleAsync(
        ListStaffSellerSubmissionsQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 50);
        var (items, total) = await repository.ListForStaffAsync(query.Status, page, pageSize, cancellationToken);
        return Result.Success(new PagedResult<SellerSubmissionSummaryDto>(
            items.Select(SellerSubmissionSummaryDto.FromDomain).ToList(),
            page,
            pageSize,
            total));
    }
}

public sealed class GetSellerSubmissionPhotoHandler(ISellerSubmissionRepository repository)
    : IQueryHandler<GetSellerSubmissionPhotoQuery, Result<SellerPhotoContent>>
{
    public async Task<Result<SellerPhotoContent>> HandleAsync(
        GetSellerSubmissionPhotoQuery query,
        CancellationToken cancellationToken = default)
    {
        var submission = await repository.GetByIdAsync(query.SubmissionId, cancellationToken);
        if (submission is null || !SellerSubmissionVisibility.CanRead(submission, query.CallerUserId, query.IsStaff))
        {
            return Result.Failure<SellerPhotoContent>(SellerSubmissionErrors.NotFound());
        }

        var photo = submission.Photos.FirstOrDefault(item => item.Id == query.PhotoId);
        return photo is null
            ? Result.Failure<SellerPhotoContent>(SellerSubmissionErrors.NotFound())
            : Result.Success(new SellerPhotoContent(photo.File, photo.ContentType));
    }
}

internal static class SellerSubmissionVisibility
{
    /// <summary>Owner-scoped reads: staff with the read grant may view any row; others only their own.</summary>
    public static bool CanRead(SellerSubmission submission, Guid? callerUserId, bool isStaff) =>
        isStaff || (callerUserId is not null && submission.OwnerUserId == callerUserId);
}

internal static class SellerSubmissionErrors
{
    public static Error NotFound() => Error.NotFound(
        "seller_submission.not_found",
        "The seller submission was not found.");
}
