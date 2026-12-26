using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehiclePublicationRepository(CatalogDbContext dbContext) : IVehiclePublicationRepository
{
    public async Task<PagedResult<VehiclePublicationQueueItemDto>> ListQueueAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var total = await dbContext.Vehicles
            .AsNoTracking()
            .LongCountAsync(cancellationToken)
            .ConfigureAwait(false);

        var vehicles = await dbContext.Vehicles
            .AsNoTracking()
            .OrderBy(v => v.BrandSlug)
            .ThenBy(v => v.ModelSlug)
            .ThenBy(v => v.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(v => new
            {
                v.Id,
                v.BrandName,
                v.ModelName,
                v.TrimName,
                v.ModelYear,
                v.PublicationStatus,
                v.TrimYearId,
                v.BrandSlug,
                v.Version,
                v.ScheduledPublishAt
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        if (vehicles.Count == 0)
        {
            return new PagedResult<VehiclePublicationQueueItemDto>([], page, pageSize, total);
        }

        var trimYearIds = vehicles
            .Where(v => v.TrimYearId is not null)
            .Select(v => v.TrimYearId!.Value)
            .Distinct()
            .ToArray();

        var specificationCounts = new Dictionary<Guid, (int Total, int Verified)>();
        var featureCounts = new Dictionary<Guid, int>();
        if (trimYearIds.Length > 0)
        {
            specificationCounts = await dbContext.VehicleSpecifications
                .AsNoTracking()
                .Where(s => trimYearIds.Contains(s.TrimYearId) && s.MarketCode == VehicleSpecification.MarketGlobal)
                .GroupBy(s => s.TrimYearId)
                .Select(group => new
                {
                    TrimYearId = group.Key,
                    Total = group.Count(),
                    Verified = group.Count(s => s.VerificationStatus == SpecificationVerificationStatus.Verified)
                })
                .ToDictionaryAsync(row => row.TrimYearId, row => (row.Total, row.Verified), cancellationToken)
                .ConfigureAwait(false);

            featureCounts = await dbContext.TrimYearFeatures
                .AsNoTracking()
                .Where(f => trimYearIds.Contains(f.TrimYearId))
                .GroupBy(f => f.TrimYearId)
                .Select(group => new { TrimYearId = group.Key, Total = group.Count() })
                .ToDictionaryAsync(row => row.TrimYearId, row => row.Total, cancellationToken)
                .ConfigureAwait(false);
        }

        var vehicleIds = vehicles.Select(v => v.Id).ToArray();
        var mediaCounts = await dbContext.VehicleMedia
            .AsNoTracking()
            .Where(m => vehicleIds.Contains(m.VehicleId))
            .GroupBy(m => m.VehicleId)
            .Select(group => new
            {
                VehicleId = group.Key,
                Total = group.Count(),
                Verified = group.Count(m => m.Verified)
            })
            .ToDictionaryAsync(row => row.VehicleId, row => (row.Total, row.Verified), cancellationToken)
            .ConfigureAwait(false);

        var publishedBrands = await dbContext.Brands
            .AsNoTracking()
            .Where(b => b.Status == BrandStatus.Published && b.DeletedAt == null)
            .Select(b => b.Slug)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        var publishedBrandSlugs = publishedBrands
            .Select(slug => slug.Value)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var items = new List<VehiclePublicationQueueItemDto>(vehicles.Count);
        foreach (var vehicle in vehicles)
        {
            var hasTaxonomy = vehicle.TrimYearId is not null;
            var specificationCount = 0;
            var verifiedSpecificationCount = 0;
            if (vehicle.TrimYearId is { } trimYearId
                && specificationCounts.TryGetValue(trimYearId, out var specs))
            {
                specificationCount = specs.Total;
                verifiedSpecificationCount = specs.Verified;
            }

            var featureCount = vehicle.TrimYearId is { } featureTrimYearId
                ? featureCounts.GetValueOrDefault(featureTrimYearId)
                : 0;
            var media = mediaCounts.GetValueOrDefault(vehicle.Id);
            var mediaCount = media.Total;
            var verifiedMediaCount = media.Verified;
            var brandPublished = publishedBrandSlugs.Contains(vehicle.BrandSlug);

            var unsatisfiedBlockers = new List<string>(2);
            if (!hasTaxonomy)
            {
                unsatisfiedBlockers.Add("taxonomy_linked");
            }

            if (specificationCount == 0)
            {
                unsatisfiedBlockers.Add("specifications_present");
            }

            var warnings = 0;
            if (!(specificationCount > 0 && verifiedSpecificationCount == specificationCount))
            {
                warnings++;
            }

            if (featureCount == 0)
            {
                warnings++;
            }

            if (mediaCount == 0)
            {
                warnings++;
            }

            if (!(mediaCount > 0 && verifiedMediaCount == mediaCount))
            {
                warnings++;
            }

            if (!brandPublished)
            {
                warnings++;
            }

            items.Add(new VehiclePublicationQueueItemDto(
                vehicle.Id,
                vehicle.BrandName,
                vehicle.ModelName,
                vehicle.TrimName,
                vehicle.ModelYear,
                vehicle.PublicationStatus.ToString(),
                unsatisfiedBlockers.Count == 0,
                unsatisfiedBlockers.Count,
                warnings,
                unsatisfiedBlockers,
                vehicle.Version,
                vehicle.ScheduledPublishAt));
        }

        return new PagedResult<VehiclePublicationQueueItemDto>(items, page, pageSize, total);
    }

    public async Task<VehiclePublicationChecklistDto?> GetChecklistAsync(
        string vehicleId,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await dbContext.Vehicles
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken);
        if (vehicle is null)
        {
            return null;
        }

        var specificationsCount = 0;
        var verifiedSpecificationsCount = 0;
        var featuresCount = 0;
        if (vehicle.TrimYearId is { } trimYearId)
        {
            var specificationQuery = dbContext.VehicleSpecifications
                .AsNoTracking()
                .Where(s => s.TrimYearId == trimYearId && s.MarketCode == VehicleSpecification.MarketGlobal);
            specificationsCount = await specificationQuery.CountAsync(cancellationToken);
            verifiedSpecificationsCount = await specificationQuery
                .CountAsync(s => s.VerificationStatus == SpecificationVerificationStatus.Verified, cancellationToken);
            featuresCount = await dbContext.TrimYearFeatures
                .AsNoTracking()
                .CountAsync(f => f.TrimYearId == trimYearId, cancellationToken);
        }

        var mediaCount = await dbContext.VehicleMedia
            .AsNoTracking()
            .CountAsync(m => m.VehicleId == vehicle.Id, cancellationToken);
        var verifiedMediaCount = await dbContext.VehicleMedia
            .AsNoTracking()
            .CountAsync(m => m.VehicleId == vehicle.Id && m.Verified, cancellationToken);

        var brandPublished = false;
        var brandSlug = BrandSlug.Create(vehicle.BrandSlug);
        if (brandSlug.IsSuccess)
        {
            brandPublished = await dbContext.Brands
                .AsNoTracking()
                .AnyAsync(
                    b => b.Slug == brandSlug.Value && b.Status == BrandStatus.Published && b.DeletedAt == null,
                    cancellationToken);
        }

        var items = new List<PublicationChecklistItemDto>
        {
            new(
                "taxonomy_linked",
                true,
                vehicle.TrimYearId is not null,
                vehicle.TrimYearId is not null
                    ? "Vehicle is linked to a normalized trim-year."
                    : "Vehicle has no trim-year link; resolvable taxonomy is required before publishing."),
            new(
                "specifications_present",
                true,
                specificationsCount > 0,
                $"Typed specifications: {specificationsCount}."),
            new(
                "specifications_verified",
                false,
                specificationsCount > 0 && verifiedSpecificationsCount == specificationsCount,
                $"Verified specifications: {verifiedSpecificationsCount} of {specificationsCount}."),
            new(
                "features_present",
                false,
                featuresCount > 0,
                $"Typed features: {featuresCount}."),
            new(
                "media_present",
                false,
                mediaCount > 0,
                $"Media items: {mediaCount}."),
            new(
                "media_verified",
                false,
                mediaCount > 0 && verifiedMediaCount == mediaCount,
                $"Verified media: {verifiedMediaCount} of {mediaCount}."),
            new(
                "brand_published",
                false,
                brandPublished,
                brandPublished ? "Brand is published." : "Brand is not published."),
        };

        return new VehiclePublicationChecklistDto(
            vehicle.Id,
            vehicle.PublicationStatus.ToString(),
            items.Where(item => item.IsBlocker).All(item => item.Satisfied),
            items,
            vehicle.Version,
            vehicle.ScheduledPublishAt);
    }
}
