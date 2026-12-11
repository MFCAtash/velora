namespace Velora.Commerce.Application.Listings;

/// <summary>Catalog vehicle identity for display. Commerce never stores Catalog data; joined read-only.</summary>
public sealed record VehicleInfo(string BrandName, string ModelName, int? ModelYear, bool IsConcept = false);

/// <summary>
/// Resolves a Catalog vehicle by `vehicle_id` to `brandName`/`modelName`/`modelYear`.
/// Commerce.Application does not reference Catalog; the host implements this. Never invents data;
/// returns null when there is no matching vehicle.
/// </summary>
public interface IVehicleInfoLookup
{
    Task<VehicleInfo?> GetAsync(string vehicleId, CancellationToken cancellationToken = default);
}

/// <summary>Default no-op; the host registers a Catalog-backed implementation.</summary>
public sealed class NullVehicleInfoLookup : IVehicleInfoLookup
{
    public Task<VehicleInfo?> GetAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        Task.FromResult<VehicleInfo?>(null);
}
