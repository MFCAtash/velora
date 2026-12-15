using System.Text.Json;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public static class VehicleDtoMapper
{
    public static VehicleCardDto ToCard(Vehicle v)
    {
        var image = v.Media
            .Where(m => string.Equals(m.Type, "image", StringComparison.OrdinalIgnoreCase) && IsPubliclyVisible(m))
            .Select(m => new VehicleImageDto(m.File, m.Alt, m.Verified))
            .FirstOrDefault();

        var title = string.Join(' ', new[] { v.BrandName, v.ModelName, v.TrimName }
            .Where(s => !string.IsNullOrWhiteSpace(s)));
        var description =
            $"{v.BrandName} {v.ModelName} {v.ModelYear}, {v.BodyType}, {v.FuelType}, {v.Drivetrain}. " +
            $"Reference data; verification status: {v.VerificationStatus}.";

        return new VehicleCardDto(
            v.Id,
            v.BrandSlug,
            v.BrandName,
            v.ModelSlug,
            v.ModelName,
            v.Generation,
            v.TrimName,
            v.ModelYear,
            v.BodyType,
            v.FuelType,
            v.Transmission,
            v.Drivetrain,
            v.PowerHp,
            // ADR-006: Catalog has no price. Reference-only, unverified, not a sale price.
            new ReferencePriceDto(
                Amount: null,
                Currency: "USD",
                ReferenceOnly: true,
                Verified: false,
                Source: "Catalog owns no price (ADR-006); see Commerce listings"),
            string.IsNullOrWhiteSpace(v.AvailabilityStatus) ? "OnRequest" : v.AvailabilityStatus,
            v.Location,
            image,
            new SeoDto(title, description, v.Slug),
            v.VerificationStatus,
            v.IsConcept,
            v.PublicationStatus.ToString());
    }

    public static VehicleDetailDto ToDetail(Vehicle v)
    {
        var media = v.Media
            .Where(m => string.Equals(m.Type, "image", StringComparison.OrdinalIgnoreCase) && IsPubliclyVisible(m))
            .Select(m => new VehicleImageDto(m.File, m.Alt, m.Verified))
            .ToList();

        return new VehicleDetailDto(
            ToCard(v),
            ParseJson(v.SpecsJson),
            ParseJson(v.ProvenanceJson),
            media);
    }

    private static bool IsPubliclyVisible(VehicleMedia media) =>
        media.Status is MediaStatus.Referenced or MediaStatus.Processed;

    private static JsonElement ParseJson(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(string.IsNullOrWhiteSpace(json) ? "{}" : json);
            return doc.RootElement.Clone();
        }
        catch (JsonException)
        {
            using var doc = JsonDocument.Parse("{}");
            return doc.RootElement.Clone();
        }
    }
}
