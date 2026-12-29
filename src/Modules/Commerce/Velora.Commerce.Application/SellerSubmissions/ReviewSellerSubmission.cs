using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

public sealed record StartSellerSubmissionReviewCommand(Guid SubmissionId) : ICommand<Result<SellerSubmissionDto>>;

public sealed record ApproveSellerSubmissionCommand(Guid SubmissionId, string Reviewer)
    : ICommand<Result<SellerSubmissionDto>>;

public sealed record RejectSellerSubmissionCommand(Guid SubmissionId, string Reviewer, string? Reason)
    : ICommand<Result<SellerSubmissionDto>>;

public sealed record RequestSellerSubmissionChangesCommand(Guid SubmissionId, string Reviewer, string? Reason)
    : ICommand<Result<SellerSubmissionDto>>;

/// <summary>Moves a submitted offer into InReview so the queue shows who is reviewing it.</summary>
public sealed class StartSellerSubmissionReviewHandler(
    ISellerSubmissionRepository repository,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<StartSellerSubmissionReviewCommand, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        StartSellerSubmissionReviewCommand command,
        CancellationToken cancellationToken = default)
    {
        var submission = await repository.GetByIdAsync(command.SubmissionId, cancellationToken);
        if (submission is null)
        {
            return Result.Failure<SellerSubmissionDto>(SellerSubmissionErrors.NotFound());
        }

        var result = submission.StartReview(clock);
        if (result.IsFailure)
        {
            return Result.Failure<SellerSubmissionDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}

/// <summary>
/// Approves the submission as a staff review outcome only. It never creates, links or publishes
/// a public <see cref="Listing"/> (ADR-006); that still requires the Catalog vehicle link and the
/// separate listing publication gates.
/// </summary>
public sealed class ApproveSellerSubmissionHandler(
    ISellerSubmissionRepository repository,
    ISellerNotificationRepository notifications,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<ApproveSellerSubmissionCommand, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        ApproveSellerSubmissionCommand command,
        CancellationToken cancellationToken = default)
    {
        var submission = await repository.GetByIdAsync(command.SubmissionId, cancellationToken);
        if (submission is null)
        {
            return Result.Failure<SellerSubmissionDto>(SellerSubmissionErrors.NotFound());
        }

        var result = submission.Approve(command.Reviewer, clock);
        if (result.IsFailure)
        {
            return Result.Failure<SellerSubmissionDto>(result.Error);
        }

        notifications.Add(SellerNotification.ForReview(submission, submission.ReviewedAt ?? clock.UtcNow));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}

public sealed class RejectSellerSubmissionHandler(
    ISellerSubmissionRepository repository,
    ISellerNotificationRepository notifications,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<RejectSellerSubmissionCommand, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        RejectSellerSubmissionCommand command,
        CancellationToken cancellationToken = default)
    {
        var submission = await repository.GetByIdAsync(command.SubmissionId, cancellationToken);
        if (submission is null)
        {
            return Result.Failure<SellerSubmissionDto>(SellerSubmissionErrors.NotFound());
        }

        var result = submission.Reject(command.Reviewer, command.Reason, clock);
        if (result.IsFailure)
        {
            return Result.Failure<SellerSubmissionDto>(result.Error);
        }

        notifications.Add(SellerNotification.ForReview(submission, submission.ReviewedAt ?? clock.UtcNow));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}

public sealed class RequestSellerSubmissionChangesHandler(
    ISellerSubmissionRepository repository,
    ISellerNotificationRepository notifications,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<RequestSellerSubmissionChangesCommand, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        RequestSellerSubmissionChangesCommand command,
        CancellationToken cancellationToken = default)
    {
        var submission = await repository.GetByIdAsync(command.SubmissionId, cancellationToken);
        if (submission is null)
        {
            return Result.Failure<SellerSubmissionDto>(SellerSubmissionErrors.NotFound());
        }

        var result = submission.RequestChanges(command.Reviewer, command.Reason, clock);
        if (result.IsFailure)
        {
            return Result.Failure<SellerSubmissionDto>(result.Error);
        }

        notifications.Add(SellerNotification.ForReview(submission, submission.ReviewedAt ?? clock.UtcNow));
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}


