using System.Text.Json;
using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>inventory.vehicle_reservation.expired</c>: records the expiry on the
/// order timeline. Staff decides next (cancel or proceed); the order status itself
/// is not auto-changed. Idempotent by saga-step check.
/// </summary>
internal sealed class VehicleReservationExpiredOutboxHandler(IOrderSagaService saga) : IOutboxHandler
{
    public string MessageType => "inventory.vehicle_reservation.expired";

    public async Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        var orderId = RequiredGuid(message.Payload, "orderId");
        await saga.HandleVehicleReservationExpiredAsync(orderId, cancellationToken);
    }

    private static Guid RequiredGuid(string payload, string property)
    {
        using var document = JsonDocument.Parse(payload);
        if (!document.RootElement.TryGetProperty(property, out var value) || !value.TryGetGuid(out var id))
        {
            throw new InvalidOperationException($"Outbox payload is missing '{property}'.");
        }

        return id;
    }
}
