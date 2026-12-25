using Velora.BuildingBlocks.Application;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

public sealed record ListListingsQuery(
    int Page = 1,
    int PageSize = 20,
    string? Status = null,
    string? VehicleId = null,
    bool PublicOnly = false) : IQuery<PagedResult<ListingDto>>;

public sealed class ListListingsHandler(
    IListingRepository repository,
    IDatabaseApplyPolicy databaseApplyPolicy,
    IVehicleInfoLookup vehicles)
    : IQueryHandler<ListListingsQuery, PagedResult<ListingDto>>
{
    private const int MaxPageSize = 100;

    public async Task<PagedResult<ListingDto>> HandleAsync(
        ListListingsQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, MaxPageSize);
        ListingStatus? status = null;

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            if (!Enum.TryParse<ListingStatus>(query.Status, true, out var parsed))
            {
                throw new ArgumentException($"Unknown listing status '{query.Status}'.", nameof(query));
            }

            status = parsed;
        }

        var (items, total) = await repository.ListAsync(
            page,
            pageSize,
            status,
            query.VehicleId,
            query.PublicOnly,
            cancellationToken);

        var listings = items.Select(listing => ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied)).ToList();

        // Read-only Catalog join for brand/model/year; never invents data. Batched so a page of
        // listings costs one Catalog round-trip instead of one query per card.
        var vehicleInfos = await vehicles.GetManyAsync(
            listings.Select(listing => listing.VehicleId).ToArray(),
            cancellationToken);
        var joined = listings
            .Select(listing => ListingDto.WithVehicleInfo(
                listing,
                vehicleInfos.TryGetValue(listing.VehicleId, out var vehicle) ? vehicle : null))
            .ToList();

        return new PagedResult<ListingDto>(joined, page, pageSize, total);
    }
}
