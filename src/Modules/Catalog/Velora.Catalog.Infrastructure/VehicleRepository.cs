using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure.Search;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleRepository(
    CatalogDbContext dbContext,
    IOptions<CatalogVisibilityOptions> visibility,
    IOptions<CatalogSearchOptions> searchOptions) : IVehicleRepository
{
    private bool RequirePublished => visibility.Value.RequirePublishedForPublicReads;

    private int CandidateCap => Math.Max(1, searchOptions.Value.CandidateCap);

    public async Task<VehicleListResult> ListAsync(
        VehicleQuery query,
        CancellationToken cancellationToken = default)
    {
        var filtered = ApplyFacetFilters(PublicVisible(dbContext.Vehicles.AsNoTracking().Include(v => v.Media)), query);

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Max(1, query.PageSize);
        var skip = (page - 1) * pageSize;
        var hasSearch = !string.IsNullOrWhiteSpace(query.Search);

        if (!hasSearch)
        {
            var totalNoSearch = await filtered.LongCountAsync(cancellationToken);
            var pageItems = await ApplySort(filtered, query.Sort)
                .Skip(skip)
                .Take(pageSize)
                .ToListAsync(cancellationToken);

            return new VehicleListResult(pageItems, totalNoSearch);
        }

        // PostgreSQL: the search read model owns relevance/typo/alias handling and paging
        // (ADR-032). In-memory providers (unit tests, design-time) keep the small-catalog
        // scorer path below so behaviour remains deterministic without PostgreSQL.
        if (VehicleSearchSql.IsAvailable(dbContext))
        {
            return await SearchViaReadModelAsync(query, cancellationToken);
        }

        // Fallback search path: honest relevance scoring + typo + Persian/Latin + alias handling.
        var candidates = await filtered.ToListAsync(cancellationToken);
        var search = query.Search!.Trim();

        var ranked = candidates
            .Select(vehicle => (Vehicle: vehicle, Score: VehicleSearchScorer.Score(vehicle, search)))
            .Where(row => row.Score > 0)
            .ToList();

        var total = ranked.Count;
        var pageSlice = OrderRanked(ranked, query.Sort)
            .Skip(skip)
            .Take(pageSize)
            .Select(row => row.Vehicle)
            .ToList();

        return new VehicleListResult(pageSlice, total);
    }

    private async Task<VehicleListResult> SearchViaReadModelAsync(
        VehicleQuery query,
        CancellationToken cancellationToken)
    {
        var (ids, total, totalCapped) = await VehicleSearchSql.SearchIdsAsync(
            dbContext, query, RequirePublished, CandidateCap, cancellationToken);
        if (ids.Count == 0) return new VehicleListResult([], total, totalCapped);

        var vehicles = await dbContext.Vehicles
            .AsNoTracking()
            .Include(v => v.Media)
            .Where(v => ids.Contains(v.Id))
            .ToListAsync(cancellationToken);

        var byId = vehicles.ToDictionary(v => v.Id, StringComparer.Ordinal);
        var ordered = ids
            .Where(byId.ContainsKey)
            .Select(id => byId[id])
            .ToList();

        return new VehicleListResult(ordered, total, totalCapped);
    }

    public Task<Vehicle?> GetByIdAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        dbContext.Vehicles.AsNoTracking().Include(v => v.Media)
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken);

    public Task<Vehicle?> GetByIdForUpdateAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        dbContext.Vehicles
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken);

    public Task<Vehicle?> GetPublicByIdAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        PublicVisible(dbContext.Vehicles.AsNoTracking().Include(v => v.Media))
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken);

    public Task<Vehicle?> GetPublicBySlugAsync(string slug, CancellationToken cancellationToken = default) =>
        PublicVisible(dbContext.Vehicles.AsNoTracking().Include(v => v.Media))
            .FirstOrDefaultAsync(v => v.Id == slug, cancellationToken);

    public async Task<IReadOnlyList<Vehicle>> ListAllAsync(CancellationToken cancellationToken = default) =>
        await PublicVisible(dbContext.Vehicles.AsNoTracking().Include(v => v.Media))
            .OrderBy(v => v.BrandSlug).ThenBy(v => v.ModelSlug).ThenBy(v => v.Id)
            .ToListAsync(cancellationToken);

    public async Task<VehicleFacetsDto> GetFacetsAsync(CancellationToken cancellationToken = default)
    {
        var vehicles = PublicVisible(dbContext.Vehicles.AsNoTracking());

        var brands = await GroupCounts(vehicles.Select(v => v.BrandSlug), cancellationToken);
        var bodyTypes = await GroupCounts(vehicles.Select(v => v.BodyType), cancellationToken);
        var fuelTypes = await GroupCounts(vehicles.Select(v => v.FuelType), cancellationToken);
        var drivetrains = await GroupCounts(vehicles.Select(v => v.Drivetrain), cancellationToken);

        return new VehicleFacetsDto(brands, bodyTypes, fuelTypes, drivetrains);
    }

    private IQueryable<Vehicle> PublicVisible(IQueryable<Vehicle> source)
    {
        // Archived is never public, regardless of environment (ADR-027).
        source = source.Where(v => v.PublicationStatus != PublicationStatus.Archived);

        // Public cards require a usable cover image; vehicles without one stay off the
        // storefront, sitemap and facets until media is attached.
        source = source.Where(v => v.Media.Any(media =>
            media.Type == "image"
            && (media.Status == MediaStatus.Referenced || media.Status == MediaStatus.Processed)
            && media.File.Trim() != ""));

        // Production requires a real publication decision; Development keeps the sample seed
        // browsable until approved data exists.
        return RequirePublished
            ? source.Where(v => v.PublicationStatus == PublicationStatus.Published)
            : source;
    }

    // Case-insensitive model matching is expressed with ToLower() so EF can translate it
    // consistently for both in-memory and PostgreSQL providers (CA1304/CA1311/CA1862).
#pragma warning disable CA1304, CA1311, CA1862
    private static IQueryable<Vehicle> ApplyFacetFilters(IQueryable<Vehicle> source, VehicleQuery query)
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

        if (!string.IsNullOrWhiteSpace(query.Model))
        {
            var model = query.Model.Trim().ToLowerInvariant();
            source = source.Where(v => v.ModelSlug == model || v.ModelName.ToLower() == model);
        }

        if (query.Year is int year)
        {
            source = source.Where(v => v.ModelYear == year);
        }

        if (!string.IsNullOrWhiteSpace(query.Transmission))
        {
            source = source.Where(VehicleTransmissionFilter.Match(query.Transmission));
        }

        return source;
    }
#pragma warning restore CA1304, CA1311, CA1862

    private static IQueryable<Vehicle> ApplySort(IQueryable<Vehicle> source, string? sort)
    {
        return (sort?.Trim().ToLowerInvariant()) switch
        {
            "brand" => source.OrderBy(v => v.BrandName).ThenBy(v => v.ModelName).ThenBy(v => v.Id),
            "model" => source.OrderBy(v => v.ModelName).ThenBy(v => v.BrandName).ThenBy(v => v.Id),
            "year" => source.OrderByDescending(v => v.ModelYear).ThenBy(v => v.BrandSlug).ThenBy(v => v.ModelSlug).ThenBy(v => v.Id),
            "power" => source.OrderByDescending(v => v.PowerHp).ThenBy(v => v.BrandSlug).ThenBy(v => v.ModelSlug).ThenBy(v => v.Id),
            _ => source.OrderBy(v => v.BrandSlug).ThenBy(v => v.ModelSlug).ThenBy(v => v.Id),
        };
    }

    private static IEnumerable<(Vehicle Vehicle, int Score)> OrderRanked(
        List<(Vehicle Vehicle, int Score)> ranked,
        string? sort)
    {
        return (sort?.Trim().ToLowerInvariant()) switch
        {
            "brand" => ranked.OrderBy(r => r.Vehicle.BrandName).ThenBy(r => r.Vehicle.ModelName).ThenBy(r => r.Vehicle.Id),
            "model" => ranked.OrderBy(r => r.Vehicle.ModelName).ThenBy(r => r.Vehicle.BrandName).ThenBy(r => r.Vehicle.Id),
            "year" => ranked.OrderByDescending(r => r.Vehicle.ModelYear).ThenBy(r => r.Vehicle.BrandSlug).ThenBy(r => r.Vehicle.ModelSlug).ThenBy(r => r.Vehicle.Id),
            "power" => ranked.OrderByDescending(r => r.Vehicle.PowerHp).ThenBy(r => r.Vehicle.BrandSlug).ThenBy(r => r.Vehicle.ModelSlug).ThenBy(r => r.Vehicle.Id),
            _ => ranked.OrderByDescending(r => r.Score).ThenBy(r => r.Vehicle.BrandSlug).ThenBy(r => r.Vehicle.ModelSlug).ThenBy(r => r.Vehicle.Id),
        };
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
