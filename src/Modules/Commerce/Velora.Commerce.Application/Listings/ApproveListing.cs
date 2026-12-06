using FluentValidation;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

public sealed record ApproveListingCommand(Guid ListingId, string ApprovedBy) : ICommand<Result<ListingDto>>;

public sealed class ApproveListingHandler(
    IListingRepository repository,
    ICommerceUnitOfWork unitOfWork,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IClock clock) : ICommandHandler<ApproveListingCommand, Result<ListingDto>>
{
    public async Task<Result<ListingDto>> HandleAsync(
        ApproveListingCommand command,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null)
        {
            return Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."));
        }

        var result = listing.ApproveLegal(command.ApprovedBy, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ListingDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied));
    }
}

public sealed class ApproveListingValidator : AbstractValidator<ApproveListingCommand>
{
    public ApproveListingValidator()
    {
        // ListingId comes from the route ({id:guid}).
        RuleFor(x => x.ApprovedBy).NotEmpty().MaximumLength(200);
    }
}
