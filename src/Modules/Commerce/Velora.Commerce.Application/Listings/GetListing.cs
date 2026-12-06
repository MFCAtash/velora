using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

public sealed record GetListingQuery(Guid Id) : IQuery<Result<ListingDto>>;

public sealed record GetListingByVehicleQuery(string VehicleId) : IQuery<Result<ListingDto>>;

public sealed class GetListingHandler(
    IListingRepository repository,
    IDatabaseApplyPolicy databaseApplyPolicy)
    : IQueryHandler<GetListingQuery, Result<ListingDto>>,
      IQueryHandler<GetListingByVehicleQuery, Result<ListingDto>>
{
    public async Task<Result<ListingDto>> HandleAsync(
        GetListingQuery query,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByIdAsync(query.Id, cancellationToken);
        return listing is null
            ? Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."))
            : Result.Success(ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied));
    }

    public async Task<Result<ListingDto>> HandleAsync(
        GetListingByVehicleQuery query,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByVehicleIdAsync(query.VehicleId, cancellationToken);
        return listing is null
            ? Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."))
            : Result.Success(ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied));
    }
}
