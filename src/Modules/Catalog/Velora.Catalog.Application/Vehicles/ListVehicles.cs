using Velora.BuildingBlocks.Application;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record ListVehiclesQuery(
    int Page = 1,
    int PageSize = 24,
    string? Brand = null,
    string? Search = null,
    string? BodyType = null,
    string? FuelType = null,
    string? Sort = null,
    string? Model = null,
    int? Year = null,
    string? Transmission = null) : IQuery<PagedResult<VehicleCardDto>>;

public sealed class ListVehiclesHandler(IVehicleRepository repository)
    : IQueryHandler<ListVehiclesQuery, PagedResult<VehicleCardDto>>
{
    private const int MaxPageSize = 100;

    public async Task<PagedResult<VehicleCardDto>> HandleAsync(
        ListVehiclesQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, MaxPageSize);

        var result = await repository.ListAsync(
            new VehicleQuery(
                page,
                pageSize,
                query.Brand,
                query.Search,
                query.BodyType,
                query.FuelType,
                query.Sort,
                query.Model,
                query.Year,
                query.Transmission),
            cancellationToken);

        // Only a first-page empty result is a genuine "no result" search; a page beyond the end
        // of a non-empty result set must not inflate the zero-result metric.
        if (page == 1 && result.Total == 0 && !string.IsNullOrWhiteSpace(query.Search))
        {
            var metric = SearchNoResultMetric.Create(query.Search, DateTimeOffset.UtcNow);
            if (metric is not null)
            {
                try
                {
                    await repository.RecordNoResultAsync(metric, cancellationToken);
                }
                catch
                {
                    // Search metrics are best-effort and must never turn a valid empty result
                    // into an error response for the visitor.
                }
            }
        }

        return new PagedResult<VehicleCardDto>(
            result.Items.Select(VehicleDtoMapper.ToCard).ToList(),
            page,
            pageSize,
            result.Total,
            result.TotalCapped);
    }
}
