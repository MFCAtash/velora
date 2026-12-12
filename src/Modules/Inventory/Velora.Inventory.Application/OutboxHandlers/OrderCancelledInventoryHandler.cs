using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Inventory.Application.OutboxHandlers;

/// <summary>
/// Compensation step: on <c>commerce.order.cancelled</c> releases the order's
/// vehicle reservation (if still active) so the vehicle can be sold again.
/// Idempotent: a redelivery after release finds nothing active and succeeds.
/// </summary>
public sealed class OrderCancelledInventoryHandler(
    IVehicleReservationRepository repository,
    IInventoryUnitOfWork unitOfWork,
    IClock clock) : IOutboxHandler
{
    public string MessageType => "commerce.order.cancelled";

    public async Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        var orderId = RequiredGuid(message.Payload, "orderId");
        var active = await repository.GetActiveByOrderAsync(orderId, cancellationToken);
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
