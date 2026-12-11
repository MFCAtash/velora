using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles the <c>sales.purchase_request.created</c> outbox message.
/// Persists a notification preference or CRM hand-off; currently a no-op that
/// satisfies the dispatcher so the outbox entry is not skipped.
/// </summary>
internal sealed class PurchaseRequestCreatedOutboxHandler : IOutboxHandler
{
    public string MessageType => "sales.purchase_request.created";

    public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        // TODO: persist notification preference / trigger CRM hand-off
        // For MVP-0 we simply acknowledge; future: write to user-notifications table / send email.
        return Task.CompletedTask;
    }
}
