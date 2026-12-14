using Velora.BuildingBlocks.Application;
using Velora.Inventory.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>inventory.vehicle_reservation.failed</c>: compensates the saga by
/// cancelling the order (finance refund is handled manually outside the system
/// in MVP-0) and recording the reason on the timeline. Idempotent by state check.
/// </summary>
internal sealed class VehicleReservationFailedOutboxHandler(IOrderSagaService saga)
    : TypedOutboxHandler<VehicleReservationFailed>(VehicleReservationFailed.MessageType)
{
    public override async Task HandleAsync(VehicleReservationFailed message, CancellationToken cancellationToken)
    {
        await saga.HandleVehicleReservationFailedAsync(message.OrderId, message.Reason, cancellationToken);
    }
}
