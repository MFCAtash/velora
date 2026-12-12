using System.Text.Json;
using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>inventory.vehicle_reservation.created</c>: records the reservation
/// milestone on the order (saga step Reserved). Idempotent by saga-step check.
/// </summary>
internal sealed class VehicleReservationCreatedOutboxHandler(IOrderSagaService saga) : IOutboxHandler
{
    public string MessageType => "inventory.vehicle_reservation.created";

    public async Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        var orderId = RequiredGuid(message.Payload, "orderId");
        await saga.HandleVehicleReservationCreatedAsync(orderId, cancellationToken);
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
