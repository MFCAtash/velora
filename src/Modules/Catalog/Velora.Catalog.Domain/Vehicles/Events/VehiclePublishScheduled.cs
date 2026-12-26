using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles.Events;

/// <summary>
/// Raised when an in-review vehicle is scheduled for publication (F5B). The transactional outbox
/// delivers it no earlier than <see cref="ScheduledAt"/>; the due handler re-checks the vehicle's
/// current schedule so cancellations/reschedules make stale messages harmless.
/// </summary>
public sealed record VehiclePublishScheduled(
    string VehicleId,
    DateTimeOffset ScheduledAt,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);
