using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Resolves Brand → Model → Generation → Trim → TrimYear for an importer snapshot and creates
/// missing reference rows once per import run. The normalized tables are the source of truth (B-01);
/// the flat <see cref="Vehicle"/> columns are a projection written from the same snapshot.
///
/// Slugs are canonical and deterministic (<see cref="TaxonomySlug.Normalize"/>), matching the
/// SQL backfill in the AddVehicleTaxonomy migration.
/// </summary>
internal sealed class VehicleTaxonomyResolver
{
    private readonly CatalogDbContext _db;
    private readonly IClock _clock;
    private readonly Dictionary<string, Guid> _brandIds = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<(Guid BrandId, string Slug), VehicleModel> _models = [];
    private readonly Dictionary<(Guid ModelId, string Slug), VehicleGeneration> _generations = [];
    private readonly Dictionary<(Guid GenerationId, string Slug), VehicleTrim> _trims = [];
    private readonly Dictionary<(Guid TrimId, int Year), VehicleTrimYear> _trimYears = [];

    private VehicleTaxonomyResolver(CatalogDbContext db, IClock clock)
    {
        _db = db;
        _clock = clock;
    }

    public static async Task<VehicleTaxonomyResolver> CreateAsync(
        CatalogDbContext dbContext,
        IClock clock,
        CancellationToken cancellationToken = default)
    {
        var resolver = new VehicleTaxonomyResolver(dbContext, clock);

        var brands = await dbContext.Brands
            .Where(brand => brand.DeletedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var brand in brands)
        {
            resolver._brandIds[brand.Slug.Value] = brand.Id;
        }

        foreach (var model in await dbContext.VehicleModels
            .Include(x => x.Translations)
            .ToListAsync(cancellationToken))
        {
            resolver._models[(model.BrandId, model.Slug.Value)] = model;
        }

        foreach (var generation in await dbContext.VehicleGenerations
            .Include(x => x.Translations)
            .ToListAsync(cancellationToken))
        {
            resolver._generations[(generation.ModelId, generation.Slug.Value)] = generation;
        }

        foreach (var trim in await dbContext.VehicleTrims
            .Include(x => x.Translations)
            .ToListAsync(cancellationToken))
        {
            resolver._trims[(trim.GenerationId, trim.Slug.Value)] = trim;
        }

        foreach (var trimYear in await dbContext.VehicleTrimYears.ToListAsync(cancellationToken))
        {
            resolver._trimYears[(trimYear.TrimId, trimYear.Year)] = trimYear;
        }

        return resolver;
    }

    /// <summary>
    /// Returns the trim-year id for the snapshot, or <c>null</c> when required identity fields are
    /// missing or invalid (the vehicle keeps its flat projection and stays visibly unlinked).
    /// </summary>
    public Guid? Resolve(VehicleSnapshot snapshot)
    {
        if (!_brandIds.TryGetValue(snapshot.BrandSlug, out var brandId))
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(snapshot.Generation) || string.IsNullOrWhiteSpace(snapshot.TrimSlug))
        {
            return null;
        }

        var modelSlug = TaxonomySlug.Create(snapshot.ModelSlug, "vehicle_model.slug");
        if (modelSlug.IsFailure)
        {
            return null;
        }

        var model = GetOrAddModel(
            brandId,
            Fallback(snapshot.ModelName, modelSlug.Value.Value),
            modelSlug.Value);

        var generationSlug = TaxonomySlug.Create(snapshot.Generation, "vehicle_generation.slug");
        if (generationSlug.IsFailure)
        {
            return null;
        }

        var generation = GetOrAddGeneration(
            model.Id,
            snapshot.Generation.Trim(),
            generationSlug.Value,
            snapshot.GenerationYearFrom);

        var trimSlug = TaxonomySlug.Create(snapshot.TrimSlug, "vehicle_trim.slug");
        if (trimSlug.IsFailure)
        {
            return null;
        }

        var trim = GetOrAddTrim(
            generation.Id,
            Fallback(snapshot.TrimName, trimSlug.Value.Value),
            trimSlug.Value);

        return GetOrAddTrimYear(trim.Id, snapshot.ModelYear)?.Id;
    }

    private VehicleModel GetOrAddModel(Guid brandId, string name, TaxonomySlug slug)
    {
        if (_models.TryGetValue((brandId, slug.Value), out var existing))
        {
            existing.UpsertTranslation("en", existing.Name, existing.Slug.Value, _clock);
            return existing;
        }

        var created = VehicleModel.Create(brandId, name, slug.Value, _clock);
        if (created.IsFailure)
        {
            throw new InvalidOperationException(
                $"Could not create taxonomy model '{slug}': {created.Error.Message}");
        }

        var model = created.Value;
        model.UpsertTranslation("en", model.Name, model.Slug.Value, _clock);
        _models[(brandId, slug.Value)] = model;
        _db.VehicleModels.Add(model);
        return model;
    }

    private VehicleGeneration GetOrAddGeneration(
        Guid modelId,
        string name,
        TaxonomySlug slug,
        int? yearFrom)
    {
        if (_generations.TryGetValue((modelId, slug.Value), out var existing))
        {
            existing.UpsertTranslation("en", existing.Name, existing.Slug.Value, _clock);
            return existing;
        }

        var created = VehicleGeneration.Create(modelId, name, slug.Value, yearFrom, null, _clock);
        if (created.IsFailure)
        {
            throw new InvalidOperationException(
                $"Could not create taxonomy generation '{slug}': {created.Error.Message}");
        }

        var generation = created.Value;
        generation.UpsertTranslation("en", generation.Name, generation.Slug.Value, _clock);
        _generations[(modelId, slug.Value)] = generation;
        _db.VehicleGenerations.Add(generation);
        return generation;
    }

    private VehicleTrim GetOrAddTrim(Guid generationId, string name, TaxonomySlug slug)
    {
        if (_trims.TryGetValue((generationId, slug.Value), out var existing))
        {
            existing.UpsertTranslation("en", existing.Name, existing.Slug.Value, _clock);
            return existing;
        }

        var created = VehicleTrim.Create(generationId, name, slug.Value, _clock);
        if (created.IsFailure)
        {
            throw new InvalidOperationException(
                $"Could not create taxonomy trim '{slug}': {created.Error.Message}");
        }

        var trim = created.Value;
        trim.UpsertTranslation("en", trim.Name, trim.Slug.Value, _clock);
        _trims[(generationId, slug.Value)] = trim;
        _db.VehicleTrims.Add(trim);
        return trim;
    }

    private VehicleTrimYear? GetOrAddTrimYear(Guid trimId, int year)
    {
        if (_trimYears.TryGetValue((trimId, year), out var existing))
        {
            return existing;
        }

        var created = VehicleTrimYear.Create(trimId, year, _clock);
        if (created.IsFailure)
        {
            return null;
        }

        var trimYear = created.Value;
        _trimYears[(trimId, year)] = trimYear;
        _db.VehicleTrimYears.Add(trimYear);
        return trimYear;
    }

    private static string Fallback(string? value, string fallback) =>
        string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();
}
