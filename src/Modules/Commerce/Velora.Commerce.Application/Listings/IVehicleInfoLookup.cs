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

    /// <summary>
    /// Resolves many Catalog vehicles in one round-trip. Missing ids are omitted from the result.
    /// Implementations backed by a database should override this to avoid N+1 queries on list pages.
    /// </summary>
    async Task<IReadOnlyDictionary<string, VehicleInfo>> GetManyAsync(
        IReadOnlyCollection<string> vehicleIds,
        CancellationToken cancellationToken = default)
    {
        var result = new Dictionary<string, VehicleInfo>(StringComparer.Ordinal);
        foreach (var vehicleId in vehicleIds.Distinct(StringComparer.Ordinal))
        {
            var info = await GetAsync(vehicleId, cancellationToken);
            if (info is not null)
            {
                result[vehicleId] = info;
            }
        }

        return result;
    }
}

/// <summary>Default no-op; the host registers a Catalog-backed implementation.</summary>
public sealed class NullVehicleInfoLookup : IVehicleInfoLookup
{
    public Task<VehicleInfo?> GetAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        Task.FromResult<VehicleInfo?>(null);

    public Task<IReadOnlyDictionary<string, VehicleInfo>> GetManyAsync(
        IReadOnlyCollection<string> vehicleIds,
        CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyDictionary<string, VehicleInfo>>(
            new Dictionary<string, VehicleInfo>(StringComparer.Ordinal));
}
