using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record VehicleQuery(
    int Page,
    int PageSize,
    string? Brand,
    string? Search,
    string? BodyType,
    string? FuelType,
    string? Sort = null);

public interface IVehicleRepository
{
    Task<(IReadOnlyList<Vehicle> Items, long Total)> ListAsync(VehicleQuery query, CancellationToken cancellationToken = default);

    Task<Vehicle?> GetByIdAsync(string vehicleId, CancellationToken cancellationToken = default);

    /// <summary>Tracked load for publication transitions (B-05); media is not eagerly loaded.</summary>
    Task<Vehicle?> GetByIdForUpdateAsync(string vehicleId, CancellationToken cancellationToken = default);

    Task<Vehicle?> GetBySlugAsync(string slug, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Vehicle>> ListAllAsync(CancellationToken cancellationToken = default);

    Task<VehicleFacetsDto> GetFacetsAsync(CancellationToken cancellationToken = default);
}
