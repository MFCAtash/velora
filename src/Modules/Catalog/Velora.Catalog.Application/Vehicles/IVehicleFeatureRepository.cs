namespace Velora.Catalog.Application.Vehicles;

/// <summary>Read port for typed trim-year features (B-03).</summary>
public interface IVehicleFeatureRepository
{
    Task<IReadOnlyList<VehicleFeatureDto>> ListByTrimYearIdAsync(
        Guid trimYearId,
        CancellationToken cancellationToken = default);
}
