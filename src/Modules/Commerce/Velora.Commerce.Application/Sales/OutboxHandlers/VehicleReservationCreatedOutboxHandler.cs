using Velora.BuildingBlocks.Application;
using Velora.Inventory.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>inventory.vehicle_reservation.created</c>: records the reservation
/// milestone on the order (saga step Reserved). Idempotent by saga-step check.
/// </summary>
internal sealed class VehicleReservationCreatedOutboxHandler(IOrderSagaService saga)
    : TypedOutboxHandler<VehicleReservationCreated>(VehicleReservationCreated.MessageType)
{
    public override async Task HandleAsync(VehicleReservationCreated message, CancellationToken cancellationToken)
    {
        await saga.HandleVehicleReservationCreatedAsync(message.OrderId, cancellationToken);
    }
}
