using System.Linq.Expressions;
using Velora.Catalog.Domain.Vehicles;

// The EF/SQL predicates intentionally lower-case columns in expressions (CA1304/CA1862)
// so both the in-memory and PostgreSQL read paths apply the same ASCII transmission kinds.
#pragma warning disable CA1304, CA1311, CA1862

namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Normalizes the structured transmission filter from I-13 and maps it to the
/// verified catalog transmission strings without adding a price/listing contract.
/// Canonical kinds are <c>automatic</c>, <c>dual-clutch</c>, <c>manual</c> and
/// <c>single-speed</c>; any other value is matched as a case-insensitive substring so
/// direct URL values such as <c>8-speed PDK</c> keep working honestly.
/// </summary>
public static class VehicleTransmissionFilter
{
    public const string Automatic = "automatic";
    public const string DualClutch = "dual-clutch";
    public const string Manual = "manual";
    public const string SingleSpeed = "single-speed";

    public static string? NormalizeKind(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        return value.Trim().ToLowerInvariant() switch
        {
            "automatic" or "auto" or "automatics" => Automatic,
            "dual-clutch" or "dualclutch" or "dual_clutch" or "dct" => DualClutch,
            "manual" => Manual,
            "single-speed" or "single_speed" or "singlespeed" or "single" => SingleSpeed,
            _ => null,
        };
    }

    public static Expression<Func<Vehicle, bool>> Match(string value)
    {
        var trimmed = value.Trim();
        var kind = NormalizeKind(trimmed);
        if (kind is null)
        {
            var term = trimmed.ToLowerInvariant();
            return vehicle => vehicle.Transmission.ToLower().Contains(term);
        }

        return kind switch
        {
            SingleSpeed => vehicle => vehicle.Transmission.ToLower().Contains("single-speed"),
            Manual => vehicle => vehicle.Transmission.ToLower().Contains("manual"),
            DualClutch => vehicle =>
                vehicle.Transmission.ToLower().Contains("dual-clutch")
                || vehicle.Transmission.ToLower().Contains("pdk")
                || vehicle.Transmission.ToLower().Contains("m steptronic"),
            Automatic => vehicle =>
                !vehicle.Transmission.ToLower().Contains("single-speed")
                && !vehicle.Transmission.ToLower().Contains("manual")
                && !vehicle.Transmission.ToLower().Contains("dual-clutch")
                && !vehicle.Transmission.ToLower().Contains("pdk")
                && !vehicle.Transmission.ToLower().Contains("m steptronic"),
            _ => _ => false,
        };
    }
}
