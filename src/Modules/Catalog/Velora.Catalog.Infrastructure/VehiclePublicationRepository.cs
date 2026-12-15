using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehiclePublicationRepository(CatalogDbContext dbContext) : IVehiclePublicationRepository
{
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
            items);
    }
}
