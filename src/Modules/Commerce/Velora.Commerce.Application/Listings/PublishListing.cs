using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

public sealed record PublishListingCommand(Guid ListingId) : ICommand<Result<ListingDto>>;

public sealed class PublishListingHandler(
    IListingRepository repository,
    ICommerceUnitOfWork unitOfWork,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IClock clock) : ICommandHandler<PublishListingCommand, Result<ListingDto>>
{
    public async Task<Result<ListingDto>> HandleAsync(
        PublishListingCommand command,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByIdAsync(command.ListingId, cancellationToken);
        if (listing is null)
        {
            return Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."));
        }

        var result = listing.Activate(databaseApplyPolicy.IsApplied, clock);
        if (result.IsFailure)
        {
            return Result.Failure<ListingDto>(result.Error);
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied));
    }
}
