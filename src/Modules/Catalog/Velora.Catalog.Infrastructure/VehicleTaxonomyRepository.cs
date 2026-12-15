using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleTaxonomyRepository(CatalogDbContext dbContext) : IVehicleTaxonomyRepository
{
    public async Task<IReadOnlyList<VehicleModelDto>> ListModelsAsync(
        string? brandSlug,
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

        return rows
            .Select(x => new VehicleModelDto(
                x.Id,
                x.BrandSlug.Value,
                x.BrandName,
                x.Slug.Value,
                x.Name,
                x.Count))
            .ToList();
    }

    public async Task<IReadOnlyList<VehicleTrimDto>> ListTrimsAsync(
        string? brandSlug,
        string? modelSlug,
        int? year,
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

        return rows
            .Select(x => new VehicleTrimDto(
                x.TrimId,
                x.BrandSlug.Value,
                x.ModelSlug.Value,
                x.Slug.Value,
                x.Name,
                x.Year))
            .ToList();
    }
}
