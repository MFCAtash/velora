using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Application.OutboxHandlers;

/// <summary>
/// Saga step (ADR-015): on <c>commerce.order.confirmed</c> creates the hard
/// vehicle-level reservation for the order, or reports the conflict back.
/// Business-idempotent: an existing reservation for this order re-publishes
/// "created"; another order's active reservation publishes "failed".
/// </summary>
public sealed class OrderConfirmedInventoryHandler(
    IVehicleReservationRepository repository,
    IInventoryUnitOfWork unitOfWork,
    IClock clock) : IOutboxHandler
{
    private static readonly TimeSpan ReservationTtl = TimeSpan.FromDays(7);

    public string MessageType => "commerce.order.confirmed";

    public async Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        var (orderId, vehicleId) = Parse(message.Payload);
        var now = clock.UtcNow;
        var idempotencyKey = $"order:{orderId}";

        var existing = await repository.GetByIdempotencyKeyAsync(idempotencyKey, cancellationToken);
        if (existing is not null)
        {
            if (existing.Status == VehicleReservationStatus.Active)
            {
                PublishCreated(existing, now);
                await unitOfWork.SaveChangesAsync(cancellationToken);
            }

            return;
        }

        var activeForVehicle = await repository.GetActiveByVehicleAsync(vehicleId, cancellationToken);
        if (activeForVehicle is not null)
        {
            PublishFailed(orderId, vehicleId, "vehicle_already_reserved", now);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return;
        }

        var created = VehicleReservation.Create(vehicleId, orderId, idempotencyKey, ReservationTtl, clock);
        if (created.IsFailure)
        {
            throw new InvalidOperationException($"Cannot create vehicle reservation: {created.Error.Message}");
        }

        repository.Add(created.Value);
        PublishCreated(created.Value, now);
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Lost a race (unique active-per-vehicle index / idempotency key).
            // Re-read committed state and publish the event that matches reality;
            // if neither winner exists, let the processor retry the message.
            repository.ClearTracking();
            var winnerByKey = await repository.GetByIdempotencyKeyAsync(idempotencyKey, cancellationToken);
            var winnerByVehicle = winnerByKey is null
                ? await repository.GetActiveByVehicleAsync(vehicleId, cancellationToken)
                : null;
            if (winnerByKey is { Status: VehicleReservationStatus.Active })
            {
                PublishCreated(winnerByKey, now);
            }
            else if (winnerByVehicle is not null)
            {
                PublishFailed(orderId, vehicleId, "vehicle_already_reserved", now);
            }
            else
            {
                throw;
            }

            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
    }

    private void PublishCreated(VehicleReservation reservation, DateTimeOffset now) =>
        repository.AddOutbox(
            "inventory.vehicle_reservation.created",
            new
            {
                orderId = reservation.OrderId,
                reservation.VehicleId,
                reservationId = reservation.Id,
                reservation.ExpiresAt,
            },
            now);

    private void PublishFailed(Guid orderId, string vehicleId, string reason, DateTimeOffset now) =>
        repository.AddOutbox(
            "inventory.vehicle_reservation.failed",
            new
            {
                orderId,
                vehicleId,
                reason,
            },
            now);

    private static (Guid OrderId, string VehicleId) Parse(string payload)
    {
        using var document = JsonDocument.Parse(payload);
        var root = document.RootElement;
        if (!root.TryGetProperty("orderId", out var orderIdElement) || !orderIdElement.TryGetGuid(out var orderId))
        {
            throw new InvalidOperationException("Outbox payload is missing 'orderId'.");
        }

        if (!root.TryGetProperty("vehicleId", out var vehicleElement) || string.IsNullOrWhiteSpace(vehicleElement.GetString()))
        {
            throw new InvalidOperationException("Outbox payload is missing 'vehicleId'.");
        }

        return (orderId, vehicleElement.GetString()!.Trim());
    }
}
