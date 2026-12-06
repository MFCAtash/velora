using Velora.BuildingBlocks.Application;

namespace Velora.Catalog.Application.Vehicles;

public sealed record ListVehicleModelsQuery : IQuery<IReadOnlyList<VehicleModelDto>>;

public sealed class ListVehicleModelsHandler(IVehicleRepository repository)
    : IQueryHandler<ListVehicleModelsQuery, IReadOnlyList<VehicleModelDto>>
{
    public async Task<IReadOnlyList<VehicleModelDto>> HandleAsync(
        ListVehicleModelsQuery query,
        CancellationToken cancellationToken = default)
    {
        var all = await repository.ListAllAsync(cancellationToken);
        return all
            .GroupBy(v => (v.BrandSlug, v.BrandName, v.ModelSlug, v.ModelName))
            .Select(g => new VehicleModelDto(g.Key.BrandSlug, g.Key.BrandName, g.Key.ModelSlug, g.Key.ModelName, g.Count()))
            .OrderBy(m => m.BrandSlug, StringComparer.OrdinalIgnoreCase)
            .ThenBy(m => m.ModelSlug, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }
}

public sealed record ListVehicleTrimsQuery : IQuery<IReadOnlyList<VehicleTrimDto>>;

public sealed class ListVehicleTrimsHandler(IVehicleRepository repository)
    : IQueryHandler<ListVehicleTrimsQuery, IReadOnlyList<VehicleTrimDto>>
{
    public async Task<IReadOnlyList<VehicleTrimDto>> HandleAsync(
        ListVehicleTrimsQuery query,
        CancellationToken cancellationToken = default)
    {
        var all = await repository.ListAllAsync(cancellationToken);
        return all
            .Where(v => !string.IsNullOrWhiteSpace(v.TrimSlug))
            .Select(v => new VehicleTrimDto(v.BrandSlug, v.ModelSlug, v.TrimSlug!, v.TrimName ?? v.TrimSlug!, v.ModelYear))
            .Distinct()
            .OrderBy(t => t.BrandSlug, StringComparer.OrdinalIgnoreCase)
            .ThenBy(t => t.ModelSlug, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }
}

public sealed record ListVehicleFacetsQuery : IQuery<VehicleFacetsDto>;

public sealed class ListVehicleFacetsHandler(IVehicleRepository repository)
    : IQueryHandler<ListVehicleFacetsQuery, VehicleFacetsDto>
{
    public Task<VehicleFacetsDto> HandleAsync(
        ListVehicleFacetsQuery query,
        CancellationToken cancellationToken = default) => repository.GetFacetsAsync(cancellationToken);
}
