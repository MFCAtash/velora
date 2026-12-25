using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Infrastructure;
using Velora.Commerce.Application.Listings;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Read-only Catalog join for Commerce listings: `brandName`/`modelName`/`modelYear` by `vehicle_id`.
/// Catalog owns identity (ADR-006); Commerce never stores it. Returns null when no vehicle matches.
/// </summary>
public sealed class CatalogVehicleInfoLookup(CatalogDbContext db) : IVehicleInfoLookup
{
    public async Task<VehicleInfo?> GetAsync(string vehicleId, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(vehicleId))
        {
            return null;
        }

        var vehicle = await db.Vehicles
            .AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken);

        return vehicle is null ? null : new VehicleInfo(vehicle.BrandName, vehicle.ModelName, vehicle.ModelYear, vehicle.IsConcept);
    }

    public async Task<IReadOnlyDictionary<string, VehicleInfo>> GetManyAsync(
        IReadOnlyCollection<string> vehicleIds,
        CancellationToken cancellationToken = default)
    {
        var ids = vehicleIds
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (ids.Length == 0)
        {
            return new Dictionary<string, VehicleInfo>(StringComparer.Ordinal);
        }

        var vehicles = await db.Vehicles
            .AsNoTracking()
            .Where(v => ids.Contains(v.Id))
            .Select(v => new { v.Id, v.BrandName, v.ModelName, v.ModelYear, v.IsConcept })
            .ToListAsync(cancellationToken);

        return vehicles.ToDictionary(
            v => v.Id,
            v => new VehicleInfo(v.BrandName, v.ModelName, v.ModelYear, v.IsConcept),
            StringComparer.Ordinal);
    }
}
