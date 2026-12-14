using Velora.BuildingBlocks.Application;
using Velora.Inventory.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>inventory.vehicle_reservation.expired</c>: records the expiry on the
/// order timeline. Staff decides next (cancel or proceed); the order status itself
/// is not auto-changed. Idempotent by saga-step check.
/// </summary>
internal sealed class VehicleReservationExpiredOutboxHandler(IOrderSagaService saga)
    : TypedOutboxHandler<VehicleReservationExpired>(VehicleReservationExpired.MessageType)
{
    public override async Task HandleAsync(VehicleReservationExpired message, CancellationToken cancellationToken)
    {
        await saga.HandleVehicleReservationExpiredAsync(message.OrderId, cancellationToken);
    }
}
