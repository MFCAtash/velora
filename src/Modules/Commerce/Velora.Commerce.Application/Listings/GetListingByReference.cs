using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Application.Listings;

public sealed record GetListingByReferenceQuery(string Reference) : IQuery<Result<ListingDto>>;

/// <summary>
/// `GET /listings/by-reference/{reference}`. Reference (`lst_...`) is the public listing id (not a
/// GUID); `brandName`/`modelName`/`modelYear` are joined read-only from Catalog, never invented.
/// </summary>
public sealed class GetListingByReferenceHandler(
    IListingRepository repository,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IVehicleInfoLookup vehicles) : IQueryHandler<GetListingByReferenceQuery, Result<ListingDto>>
{
    public async Task<Result<ListingDto>> HandleAsync(
        GetListingByReferenceQuery query,
        CancellationToken cancellationToken = default)
    {
        var listing = await repository.GetByReferenceAsync(query.Reference, cancellationToken);
        if (listing is null)
        {
            return Result.Failure<ListingDto>(Error.NotFound("listing.not_found", "The listing was not found."));
        }

        var dto = ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied);
        var vehicle = await vehicles.GetAsync(listing.VehicleId, cancellationToken);
        return Result.Success(ListingDto.WithVehicleInfo(dto, vehicle));
    }
}
