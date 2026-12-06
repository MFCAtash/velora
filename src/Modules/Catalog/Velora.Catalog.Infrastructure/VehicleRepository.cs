using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleRepository(CatalogDbContext dbContext) : IVehicleRepository
{
    public async Task<(IReadOnlyList<Vehicle> Items, long Total)> ListAsync(
        VehicleQuery query,
        CancellationToken cancellationToken = default)
    {
        var filtered = ApplyFilters(dbContext.Vehicles.AsNoTracking().Include(v => v.Media), query);

        var total = await filtered.LongCountAsync(cancellationToken);

        var items = await filtered
            .OrderBy(v => v.BrandSlug)
            .ThenBy(v => v.ModelSlug)
            .ThenBy(v => v.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public Task<Vehicle?> GetByIdAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        dbContext.Vehicles.AsNoTracking().Include(v => v.Media)
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken);

    public Task<Vehicle?> GetBySlugAsync(string slug, CancellationToken cancellationToken = default) =>
        dbContext.Vehicles.AsNoTracking().Include(v => v.Media)
            .FirstOrDefaultAsync(v => v.Id == slug, cancellationToken);

    public async Task<IReadOnlyList<Vehicle>> ListAllAsync(CancellationToken cancellationToken = default) =>
        await dbContext.Vehicles.AsNoTracking().Include(v => v.Media)
            .OrderBy(v => v.BrandSlug).ThenBy(v => v.ModelSlug).ThenBy(v => v.Id)
            .ToListAsync(cancellationToken);

    public async Task<VehicleFacetsDto> GetFacetsAsync(CancellationToken cancellationToken = default)
    {
        var vehicles = dbContext.Vehicles.AsNoTracking();

        var brands = await GroupCounts(vehicles.Select(v => v.BrandSlug), cancellationToken);
        var bodyTypes = await GroupCounts(vehicles.Select(v => v.BodyType), cancellationToken);
        var fuelTypes = await GroupCounts(vehicles.Select(v => v.FuelType), cancellationToken);
        var drivetrains = await GroupCounts(vehicles.Select(v => v.Drivetrain), cancellationToken);

        return new VehicleFacetsDto(brands, bodyTypes, fuelTypes, drivetrains);
    }

    private static IQueryable<Vehicle> ApplyFilters(IQueryable<Vehicle> source, VehicleQuery query)
    {
        if (!string.IsNullOrWhiteSpace(query.Brand))
        {
            var brand = query.Brand.Trim();
            source = source.Where(v => v.BrandSlug == brand || v.BrandName == brand);
        }

        if (!string.IsNullOrWhiteSpace(query.BodyType))
        {
            var bodyType = query.BodyType.Trim();
            source = source.Where(v => v.BodyType == bodyType);
        }

        if (!string.IsNullOrWhiteSpace(query.FuelType))
        {
            var fuelType = query.FuelType.Trim();
            source = source.Where(v => v.FuelType == fuelType);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim();
            source = source.Where(v =>
                v.BrandName.Contains(search) ||
                v.ModelName.Contains(search) ||
                (v.TrimName != null && v.TrimName.Contains(search)) ||
                v.Id.Contains(search));
        }

        return source;
    }

    private static async Task<IReadOnlyList<FacetValueDto>> GroupCounts(
        IQueryable<string> source,
        CancellationToken cancellationToken)
    {
        var rows = await source
            .Where(s => s != string.Empty)
            .GroupBy(s => s)
            .Select(g => new FacetValueDto(g.Key, g.Count()))
            .ToListAsync(cancellationToken);

        return rows.OrderBy(r => r.Value, StringComparer.OrdinalIgnoreCase).ToList();
    }
}
