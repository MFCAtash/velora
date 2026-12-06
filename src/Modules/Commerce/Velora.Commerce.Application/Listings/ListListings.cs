using Velora.BuildingBlocks.Application;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

public sealed record ListListingsQuery(
    int Page = 1,
    int PageSize = 20,
    string? Status = null,
    string? VehicleId = null) : IQuery<PagedResult<ListingDto>>;

public sealed class ListListingsHandler(
    IListingRepository repository,
    IDatabaseApplyPolicy databaseApplyPolicy)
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
            cancellationToken);

        return new PagedResult<ListingDto>(
            items.Select(listing => ListingDto.FromDomain(listing, databaseApplyPolicy.IsApplied)).ToList(),
            page,
            pageSize,
            total);
    }
}
