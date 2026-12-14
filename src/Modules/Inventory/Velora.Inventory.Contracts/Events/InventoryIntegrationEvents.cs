using Velora.BuildingBlocks.Contracts;

namespace Velora.Inventory.Contracts.Events;

/// <summary>
/// Inventory-owned integration events published through the transactional outbox.
/// The <see cref="MessageType"/> constants preserve the exact legacy wire names.
/// </summary>
public static class InventoryEventTypes
{
    public const string VehicleReservationCreated = "inventory.vehicle_reservation.created";
    public const string VehicleReservationFailed = "inventory.vehicle_reservation.failed";
    public const string VehicleReservationExpired = "inventory.vehicle_reservation.expired";
}

/// <summary>Saga step: the vehicle-level hard reservation was created for the order.</summary>
public sealed record VehicleReservationCreated : IntegrationEvent
{
    public const string MessageType = InventoryEventTypes.VehicleReservationCreated;

    public override string EventName => MessageType;

    public Guid OrderId { get; init; }

    public string VehicleId { get; init; } = string.Empty;

    public Guid ReservationId { get; init; }

    public DateTimeOffset ExpiresAt { get; init; }
}

/// <summary>Saga compensation signal: the vehicle could not be reserved (already held).</summary>
public sealed record VehicleReservationFailed : IntegrationEvent
{
    public const string MessageType = InventoryEventTypes.VehicleReservationFailed;

    public override string EventName => MessageType;

    public Guid OrderId { get; init; }

    public string VehicleId { get; init; } = string.Empty;

    public string? Reason { get; init; }
}

/// <summary>Saga signal: an active reservation passed its TTL and expired.</summary>
public sealed record VehicleReservationExpired : IntegrationEvent
{
    public const string MessageType = InventoryEventTypes.VehicleReservationExpired;

    public override string EventName => MessageType;

    public Guid OrderId { get; init; }

    public string VehicleId { get; init; } = string.Empty;

    public Guid ReservationId { get; init; }
}
