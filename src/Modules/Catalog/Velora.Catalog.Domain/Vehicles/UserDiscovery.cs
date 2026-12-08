namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// Per-user catalog discovery data (Garage / Collections / Notes / Saved Searches).
/// Owner-scoped; no PII required; no price/listing/VIN; concept catalog entries are not sellable.
/// </summary>
public sealed record UserGarage(
    Guid Id,
    Guid UserId,
    string Name,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<UserCollectionVehicle> Vehicles);

public sealed record UserCollectionVehicle(
    string VehicleId,
    string? Note,
    DateTimeOffset AddedAt,
    DateTimeOffset UpdatedAt);

public sealed record UserSavedSearch(
    Guid Id,
    Guid UserId,
    string Name,
    string ParamsJson,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);
