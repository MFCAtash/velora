using Velora.Inventory.Domain;

namespace Velora.Inventory.Application;

/// <summary>
/// Vehicle-level hard reservations (ADR-015) backing the order saga.
/// Implementations persist through the inventory DbContext; the partial unique
/// index (one Active row per vehicle) is the concurrency backstop.
/// </summary>
public interface IVehicleReservationRepository
{
    Task<VehicleReservation?> GetByIdempotencyKeyAsync(string idempotencyKey, CancellationToken cancellationToken = default);

    Task<VehicleReservation?> GetActiveByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default);

    Task<VehicleReservation?> GetActiveByOrderAsync(Guid orderId, CancellationToken cancellationToken = default);

    void Add(VehicleReservation reservation);

    /// <summary>Stages an outbox row in the same unit of work (Module = "inventory").</summary>
    void AddOutbox(string type, object payload, DateTimeOffset occurredAt);

    /// <summary>Drops tracked changes after a failed save so the caller can re-query and retry cleanly.</summary>
    void ClearTracking();
}
