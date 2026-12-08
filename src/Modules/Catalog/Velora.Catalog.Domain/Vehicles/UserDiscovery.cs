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

/// <summary>Per-user alert rule: saved-search matching, active flag, no-double notifications.</summary>
public sealed record UserAlertRule(
    Guid Id,
    Guid UserId,
    string Name,
    string ParamsJson,
    bool IsActive,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

/// <summary>Per-user notification. Content generated from verified Catalog; no PII/query payload duplication.</summary>
public sealed record UserNotification(
    Guid Id,
    Guid UserId,
    Guid RuleId,
    string VehicleId,
    string Title,
    string Body,
    string EventType,
    DateTimeOffset CreatedAt,
    bool IsRead,
    DateTimeOffset? ReadAt);
