namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// Append-only anonymous engagement event for catalog discovery analytics.
/// No PII, no card data, no free-form query text, no secrets; only allow-listed event
/// types + optional verified vehicle id + coarse result count + timestamp.
/// </summary>
public sealed record EngagementEvent(
    Guid Id,
    string EventType,
    string? VehicleId,
    int? ResultCount,
    DateTimeOffset OccurredAt);

public sealed record EngagementTypeCount(string EventType, int Count);

public sealed record VehicleEngagementCount(string VehicleId, int Count);

public sealed record EngagementSummary(
    int TotalEvents,
    IReadOnlyList<EngagementTypeCount> ByType,
    IReadOnlyList<VehicleEngagementCount> TopVehicles,
    DateTimeOffset Since);
