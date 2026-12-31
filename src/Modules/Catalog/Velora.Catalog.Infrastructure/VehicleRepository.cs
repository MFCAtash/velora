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
        var pageSlice = OrderRankedHybrid(ranked, search, query.Sort)
            .Skip(skip)
            .Take(pageSize)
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

    public async Task<IReadOnlyList<Vehicle>> ListSimilarAsync(
        string vehicleId,
        int limit,
        CancellationToken cancellationToken = default)
    {
        var source = await GetPublicByIdAsync(vehicleId, cancellationToken);
        if (source is null) return [];

        var bodyType = source.BodyType;
        var fuelType = source.FuelType;
        var brandSlug = source.BrandSlug;
        var drivetrain = source.Drivetrain;

        return await PublicVisible(dbContext.Vehicles.AsNoTracking().Include(v => v.Media))
            .Where(v => v.Id != vehicleId
                && (v.BodyType == bodyType
                    || v.FuelType == fuelType
                    || v.BrandSlug == brandSlug
                    || v.Drivetrain == drivetrain))
            .OrderByDescending(v =>
                (v.BodyType == bodyType ? 2 : 0)
                + (v.FuelType == fuelType ? 2 : 0)
                + (v.BrandSlug == brandSlug ? 1 : 0)
                + (v.Drivetrain == drivetrain ? 1 : 0))
            .ThenByDescending(v => v.ModelYear)
            .ThenBy(v => v.BrandSlug)
            .ThenBy(v => v.ModelSlug)
            .ThenBy(v => v.Id)
            .Take(Math.Max(1, limit))
            .ToListAsync(cancellationToken);
    }

    public async Task RecordNoResultAsync(
        SearchNoResultAggregateInput input,
        CancellationToken cancellationToken = default)
    {
        if (dbContext.Database.IsRelational())
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                 INSERT INTO catalog.search_no_result_aggregates (query_hash, query_text, count, first_seen_at, last_seen_at)
                 VALUES ({input.QueryHash}, {input.QueryText}, 1, {input.Now}, {input.Now})
                 ON CONFLICT (query_hash) DO UPDATE
                 SET count = catalog.search_no_result_aggregates.count + 1,
                     query_text = EXCLUDED.query_text,
                     last_seen_at = EXCLUDED.last_seen_at
                 """,
                cancellationToken);
            return;
        }

        var existing = await dbContext.SearchNoResultAggregates
            .FirstOrDefaultAsync(row => row.QueryHash == input.QueryHash, cancellationToken);
        if (existing is null)
        {
            dbContext.SearchNoResultAggregates.Add(new SearchNoResultAggregate
            {
                QueryHash = input.QueryHash,
                QueryText = input.QueryText.Length > SearchNoResultAggregate.MaxQueryTextLength
                    ? input.QueryText[..SearchNoResultAggregate.MaxQueryTextLength]
                    : input.QueryText,
                Count = 1,
                FirstSeenAt = input.Now,
                LastSeenAt = input.Now,
            });
        }
        else
        {
            existing.Count++;
            existing.LastSeenAt = input.Now;
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SearchNoResultItemDto>> ListSearchNoResultsAsync(
        int limit,
        CancellationToken cancellationToken = default)
    {
        return await dbContext.SearchNoResultAggregates
            .AsNoTracking()
            .OrderByDescending(row => row.Count)
            .ThenByDescending(row => row.LastSeenAt)
            .Take(Math.Max(1, limit))
            .Select(row => new SearchNoResultItemDto(row.QueryText, row.Count, row.FirstSeenAt, row.LastSeenAt))
            .ToListAsync(cancellationToken);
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

    /// <summary>
    /// Default relevance fuses the lexical scorer ranking with a character-trigram ranking using
    /// Reciprocal Rank Fusion (same k=60 formula as the PostgreSQL read path). Explicit sort
    /// choices keep their deterministic order.
    /// </summary>
    private static IEnumerable<Vehicle> OrderRankedHybrid(
        List<(Vehicle Vehicle, int Score)> ranked,
        string search,
        string? sort)
    {
        if (!string.IsNullOrWhiteSpace(sort) && !string.Equals(sort.Trim(), "relevance", StringComparison.OrdinalIgnoreCase))
        {
            return OrderRanked(ranked, sort).Select(row => row.Vehicle);
        }

        var lexical = ranked
            .OrderByDescending(row => row.Score)
            .ThenBy(row => row.Vehicle.BrandSlug, StringComparer.Ordinal)
            .ThenBy(row => row.Vehicle.ModelSlug, StringComparer.Ordinal)
            .ThenBy(row => row.Vehicle.Id, StringComparer.Ordinal)
            .Select(row => row.Vehicle)
            .ToList();

        var trigram = ranked
            .Select(row => (
                Vehicle: row.Vehicle,
                Similarity: HybridRanker.TrigramSimilarity(search, VehicleSearchText.Build(row.Vehicle))))
            .Where(row => row.Similarity >= HybridRanker.TrigramMinSimilarity)
            .OrderByDescending(row => row.Similarity)
            .ThenBy(row => row.Vehicle.BrandSlug, StringComparer.Ordinal)
            .ThenBy(row => row.Vehicle.Id, StringComparer.Ordinal)
            .Select(row => row.Vehicle)
            .ToList();

        return HybridRanker.Fuse(lexical, trigram, vehicle => vehicle.Id);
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
