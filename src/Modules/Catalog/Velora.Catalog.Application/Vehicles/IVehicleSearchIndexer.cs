namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Maintains the catalog search read model (ADR-016/ADR-032). Write paths update it in the same
/// transaction as the vehicle change; this explicit full rebuild is the operational safety net
/// after restores, bulk SQL changes or a deployment that predates the read model.
/// </summary>
public interface IVehicleSearchIndexer
{
    Task ReindexAllAsync(CancellationToken cancellationToken = default);
}
