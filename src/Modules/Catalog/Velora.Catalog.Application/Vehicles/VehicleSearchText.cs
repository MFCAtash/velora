using System.Globalization;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Builds the normalized document text stored in the catalog search read model (ADR-032).
/// Only public reference identity/spec fields are indexed: never price, listing, VIN or stock.
/// Brand aliases are added so «بی ام و» / «BMW» / «ب ام و» resolve to the same documents.
/// </summary>
public static class VehicleSearchText
{
    public static string Build(Vehicle vehicle)
    {
        ArgumentNullException.ThrowIfNull(vehicle);

        var parts = new List<string>
        {
            vehicle.BrandName,
            vehicle.BrandSlug,
            vehicle.ModelName,
            vehicle.ModelSlug,
            vehicle.Id,
            vehicle.BodyType,
            vehicle.FuelType,
            vehicle.Transmission,
            vehicle.Drivetrain,
            vehicle.ModelYear.ToString(CultureInfo.InvariantCulture),
        };

        parts.AddRange(VehicleSearchVocabulary.AliasesFor(vehicle.BrandSlug));

        if (!string.IsNullOrWhiteSpace(vehicle.Generation)) parts.Add(vehicle.Generation);
        if (!string.IsNullOrWhiteSpace(vehicle.TrimName)) parts.Add(vehicle.TrimName);
        if (!string.IsNullOrWhiteSpace(vehicle.TrimSlug)) parts.Add(vehicle.TrimSlug);
        if (!string.IsNullOrWhiteSpace(vehicle.EngineDescription)) parts.Add(vehicle.EngineDescription);

        return SearchTextNormalizer.Normalize(string.Join(' ', parts));
    }
}
