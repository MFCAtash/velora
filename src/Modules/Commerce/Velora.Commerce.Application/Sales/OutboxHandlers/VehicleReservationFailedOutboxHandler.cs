using System.Text.Json;
using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>inventory.vehicle_reservation.failed</c>: compensates the saga by
/// cancelling the order (finance refund is handled manually outside the system
/// in MVP-0) and recording the reason on the timeline. Idempotent by state check.
/// </summary>
internal sealed class VehicleReservationFailedOutboxHandler(IOrderSagaService saga) : IOutboxHandler
{
    public string MessageType => "inventory.vehicle_reservation.failed";

    public async Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        using var document = JsonDocument.Parse(message.Payload);
        var root = document.RootElement;
        if (!root.TryGetProperty("orderId", out var orderIdElement) || !orderIdElement.TryGetGuid(out var orderId))
        {
            throw new InvalidOperationException("Outbox payload is missing 'orderId'.");
        }

        var reason = root.TryGetProperty("reason", out var reasonElement)
            ? reasonElement.GetString()
            : null;
        await saga.HandleVehicleReservationFailedAsync(orderId, reason, cancellationToken);
    }
}
