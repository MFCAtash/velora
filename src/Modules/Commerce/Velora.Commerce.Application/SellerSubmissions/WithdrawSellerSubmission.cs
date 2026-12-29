using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

public sealed record WithdrawSellerSubmissionCommand(Guid SubmissionId, Guid OwnerUserId)
    : ICommand<Result<SellerSubmissionDto>>;

public sealed class WithdrawSellerSubmissionHandler(
    ISellerSubmissionRepository repository,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<WithdrawSellerSubmissionCommand, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        WithdrawSellerSubmissionCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.OwnerUserId == Guid.Empty)
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.owner_required",
                "An authenticated owner is required."));
        }

        var submission = await repository.GetByIdAsync(command.SubmissionId, cancellationToken);
        if (submission is null || submission.OwnerUserId != command.OwnerUserId)
        {
            // Anti-IDOR: a foreign submission is indistinguishable from a missing one.
            return Result.Failure<SellerSubmissionDto>(SellerSubmissionErrors.NotFound());
        }

        var result = submission.Withdraw(command.OwnerUserId, clock);
        if (result.IsFailure)
        {
            return Result.Failure<SellerSubmissionDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}
