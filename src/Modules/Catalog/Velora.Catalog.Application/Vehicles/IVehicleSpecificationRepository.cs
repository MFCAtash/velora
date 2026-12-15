namespace Velora.Catalog.Application.Vehicles;

/// <summary>Read port for typed trim-year specifications (B-02).</summary>
public interface IVehicleSpecificationRepository
{
    Task<IReadOnlyList<VehicleSpecificationDto>> ListByTrimYearIdAsync(
        Guid trimYearId,
        CancellationToken cancellationToken = default);
}
