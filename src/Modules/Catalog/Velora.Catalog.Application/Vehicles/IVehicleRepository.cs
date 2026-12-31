using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record VehicleQuery(
    int Page,
    int PageSize,
    string? Brand,
    string? Search,
    string? BodyType,
    string? FuelType,
    string? Sort = null,
    string? Model = null,
    int? Year = null,
    string? Transmission = null);

/// <summary>
/// Catalog list result. <see cref="TotalCapped"/> is true when the free-text search ranked a
/// bounded candidate set (ADR-005 scale envelope) and <see cref="Total"/> is the cap rather than an
/// exact count, so callers can present the total honestly instead of a misleading exact number.
/// </summary>
public sealed record VehicleListResult(IReadOnlyList<Vehicle> Items, long Total, bool TotalCapped = false);

public interface IVehicleRepository
{
    Task<VehicleListResult> ListAsync(VehicleQuery query, CancellationToken cancellationToken = default);

    /// <summary>
    /// Unfiltered read used by staff flows that must see unpublished vehicles
    /// (media upload, internal lookups). Public detail must use <see cref="GetPublicByIdAsync"/>.
    /// </summary>
    Task<Vehicle?> GetByIdAsync(string vehicleId, CancellationToken cancellationToken = default);

    /// <summary>Tracked load for publication transitions (B-05); media is not eagerly loaded.</summary>
    Task<Vehicle?> GetByIdForUpdateAsync(string vehicleId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Public detail lookup (ADR-027): always hides Archived and, with the visibility policy on,
    /// hides anything that is not Published. Returns null so callers map it to an honest 404.
    /// </summary>
    Task<Vehicle?> GetPublicByIdAsync(string vehicleId, CancellationToken cancellationToken = default);

    /// <inheritdoc cref="GetPublicByIdAsync"/>
    Task<Vehicle?> GetPublicBySlugAsync(string slug, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Vehicle>> ListAllAsync(CancellationToken cancellationToken = default);

    Task<VehicleFacetsDto> GetFacetsAsync(CancellationToken cancellationToken = default);

    /// <summary>
    /// Public "more like this" candidates scored only by verified taxonomy
    /// (body/fuel/brand/drivetrain), excluding the source vehicle. Never uses price or VIN.
    /// </summary>
    Task<IReadOnlyList<Vehicle>> ListSimilarAsync(
        string vehicleId,
        int limit,
        CancellationToken cancellationToken = default);

    /// <summary>Best-effort aggregate increment for a zero-result search query.</summary>
    Task RecordNoResultAsync(
        SearchNoResultAggregateInput input,
        CancellationToken cancellationToken = default);

    /// <summary>Top aggregate zero-result queries for staff (never per-user data).</summary>
    Task<IReadOnlyList<SearchNoResultItemDto>> ListSearchNoResultsAsync(
        int limit,
        CancellationToken cancellationToken = default);
}
