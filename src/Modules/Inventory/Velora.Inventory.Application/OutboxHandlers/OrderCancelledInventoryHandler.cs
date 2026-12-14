using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Contracts.Events;

namespace Velora.Inventory.Application.OutboxHandlers;

/// <summary>
/// Compensation step: on <c>commerce.order.cancelled</c> releases the order's
/// vehicle reservation (if still active) so the vehicle can be sold again.
/// Idempotent: a redelivery after release finds nothing active and succeeds.
/// </summary>
public sealed class OrderCancelledInventoryHandler(
    IVehicleReservationRepository repository,
    IInventoryUnitOfWork unitOfWork,
    IClock clock) : TypedOutboxHandler<OrderCancelled>(OrderCancelled.MessageType)
{
    public override async Task HandleAsync(OrderCancelled message, CancellationToken cancellationToken)
    {
        var active = await repository.GetActiveByOrderAsync(message.OrderId, cancellationToken);
        if (active is null)
        {
            return;
        }

        var released = active.Release(clock);
        if (released.IsFailure)
        {
            throw new InvalidOperationException($"Cannot release vehicle reservation: {released.Error.Message}");
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
    }
}
