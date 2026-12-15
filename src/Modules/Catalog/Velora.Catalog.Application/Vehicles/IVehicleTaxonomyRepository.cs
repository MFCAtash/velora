namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Read port for the normalized catalog taxonomy (B-01). The flat <c>Vehicle</c> columns stay
/// as a projection; these queries read the normalized tables.
/// </summary>
public interface IVehicleTaxonomyRepository
{
    Task<IReadOnlyList<VehicleModelDto>> ListModelsAsync(
        string? brandSlug,
        string? lang,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<VehicleTrimDto>> ListTrimsAsync(
        string? brandSlug,
        string? modelSlug,
        int? year,
        string? lang,
        CancellationToken cancellationToken = default);
}
