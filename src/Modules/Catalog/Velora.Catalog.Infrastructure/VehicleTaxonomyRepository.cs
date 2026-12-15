using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleTaxonomyRepository(CatalogDbContext dbContext) : IVehicleTaxonomyRepository
{
    public async Task<IReadOnlyList<VehicleModelDto>> ListModelsAsync(
        string? brandSlug,
        string? lang,
        CancellationToken cancellationToken = default)
    {
        BrandSlug? brandFilter = null;
        if (!string.IsNullOrWhiteSpace(brandSlug))
        {
            var parsed = BrandSlug.Create(brandSlug);
            if (parsed.IsFailure)
            {
                return [];
            }

            brandFilter = parsed.Value;
        }

        var vehicleCounts =
            from vehicle in dbContext.Vehicles
            where vehicle.TrimYearId != null
            join trimYear in dbContext.VehicleTrimYears on vehicle.TrimYearId equals (Guid?)trimYear.Id
            join trim in dbContext.VehicleTrims on trimYear.TrimId equals trim.Id
            join generation in dbContext.VehicleGenerations on trim.GenerationId equals generation.Id
            group generation by generation.ModelId
            into grouped
            select new { ModelId = grouped.Key, Count = grouped.Count() };

        var query =
            from model in dbContext.VehicleModels.AsNoTracking()
            join brand in dbContext.Brands.AsNoTracking() on model.BrandId equals brand.Id
            join counts in vehicleCounts on model.Id equals counts.ModelId into countJoin
            from counts in countJoin.DefaultIfEmpty()
            select new
            {
                model.Id,
                model.Name,
                model.Slug,
                BrandSlug = brand.Slug,
                BrandName = brand.Name,
                Count = counts == null ? 0 : counts.Count,
            };

        if (brandFilter is not null)
        {
            query = query.Where(x => x.BrandSlug == brandFilter);
        }

        var rows = await query
            .OrderBy(x => x.BrandName)
            .ThenBy(x => x.Name)
            .ToListAsync(cancellationToken);

        var models = rows
            .Select(x => new VehicleModelDto(
                x.Id,
                x.BrandSlug.Value,
                x.BrandName,
                x.Slug.Value,
                x.Name,
                x.Count))
            .ToList();

        return await WithModelTranslationsAsync(models, lang, cancellationToken);
    }

    public async Task<IReadOnlyList<VehicleTrimDto>> ListTrimsAsync(
        string? brandSlug,
        string? modelSlug,
        int? year,
        string? lang,
        CancellationToken cancellationToken = default)
    {
        BrandSlug? brandFilter = null;
        if (!string.IsNullOrWhiteSpace(brandSlug))
        {
            var parsed = BrandSlug.Create(brandSlug);
            if (parsed.IsFailure)
            {
                return [];
            }

            brandFilter = parsed.Value;
        }

        TaxonomySlug? modelFilter = null;
        if (!string.IsNullOrWhiteSpace(modelSlug))
        {
            var parsed = TaxonomySlug.Create(modelSlug, "vehicle_model.slug");
            if (parsed.IsFailure)
            {
                return [];
            }

            modelFilter = parsed.Value;
        }

        var query =
            from trimYear in dbContext.VehicleTrimYears.AsNoTracking()
            join trim in dbContext.VehicleTrims.AsNoTracking() on trimYear.TrimId equals trim.Id
            join generation in dbContext.VehicleGenerations.AsNoTracking() on trim.GenerationId equals generation.Id
            join model in dbContext.VehicleModels.AsNoTracking() on generation.ModelId equals model.Id
            join brand in dbContext.Brands.AsNoTracking() on model.BrandId equals brand.Id
            select new
            {
                TrimId = trim.Id,
                trim.Name,
                trim.Slug,
                ModelSlug = model.Slug,
                BrandName = brand.Name,
                BrandSlug = brand.Slug,
                trimYear.Year,
            };

        if (brandFilter is not null)
        {
            query = query.Where(x => x.BrandSlug == brandFilter);
        }

        if (modelFilter is not null)
        {
            query = query.Where(x => x.ModelSlug == modelFilter);
        }

        if (year is not null)
        {
            query = query.Where(x => x.Year == year);
        }

        var rows = await query
            .OrderBy(x => x.BrandName)
            .ThenBy(x => x.Name)
            .ThenBy(x => x.Year)
            .ToListAsync(cancellationToken);

        var trims = rows
            .Select(x => new VehicleTrimDto(
                x.TrimId,
                x.BrandSlug.Value,
                x.ModelSlug.Value,
                x.Slug.Value,
                x.Name,
                x.Year))
            .ToList();

        return await WithTrimTranslationsAsync(trims, lang, cancellationToken);
    }

    private async Task<IReadOnlyList<VehicleModelDto>> WithModelTranslationsAsync(
        List<VehicleModelDto> models,
        string? lang,
        CancellationToken cancellationToken)
    {
        var language = NormalizeLang(lang);
        if (language is null || models.Count == 0)
        {
            return models;
        }

        var modelIds = models.Select(model => model.Id).ToArray();
        var modelsWithTranslations = await dbContext.VehicleModels
            .AsNoTracking()
            .Include(model => model.Translations)
            .Where(model => modelIds.Contains(model.Id))
            .ToListAsync(cancellationToken);
        var byModelId = modelsWithTranslations.ToDictionary(
            model => model.Id,
            model => model.Translations.FirstOrDefault(t => t.LanguageCode == language));

        return models
            .Select(model => byModelId.TryGetValue(model.Id, out var translation) && translation is not null
                ? model with { LocalizedName = translation.Name, LocalizedSlug = translation.Slug }
                : model)
            .ToList();
    }

    private async Task<IReadOnlyList<VehicleTrimDto>> WithTrimTranslationsAsync(
        List<VehicleTrimDto> trims,
        string? lang,
        CancellationToken cancellationToken)
    {
        var language = NormalizeLang(lang);
        if (language is null || trims.Count == 0)
        {
            return trims;
        }

        var trimIds = trims.Select(trim => trim.Id).Distinct().ToArray();
        var trimsWithTranslations = await dbContext.VehicleTrims
            .AsNoTracking()
            .Include(trim => trim.Translations)
            .Where(trim => trimIds.Contains(trim.Id))
            .ToListAsync(cancellationToken);
        var byTrimId = trimsWithTranslations.ToDictionary(
            trim => trim.Id,
            trim => trim.Translations.FirstOrDefault(t => t.LanguageCode == language));

        return trims
            .Select(trim => byTrimId.TryGetValue(trim.Id, out var translation) && translation is not null
                ? trim with { LocalizedName = translation.Name, LocalizedSlug = translation.Slug }
                : trim)
            .ToList();
    }

    private static string? NormalizeLang(string? lang)
    {
        if (string.IsNullOrWhiteSpace(lang))
        {
            return null;
        }

        var normalized = lang.Trim().ToLowerInvariant();
        return normalized.Length is >= 2 and <= 10 ? normalized : null;
    }
}
