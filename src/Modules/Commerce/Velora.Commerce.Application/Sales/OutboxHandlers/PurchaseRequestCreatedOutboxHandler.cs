using Velora.BuildingBlocks.Application;
using Velora.Commerce.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>sales.purchase_request.created</c>. Persists a notification preference or
/// CRM hand-off; currently a no-op that satisfies the dispatcher so the outbox entry is
/// acknowledged and not retried.
/// </summary>
internal sealed class PurchaseRequestCreatedOutboxHandler()
    : TypedOutboxHandler<PurchaseRequestCreated>(PurchaseRequestCreated.MessageType)
{
    public override Task HandleAsync(PurchaseRequestCreated message, CancellationToken cancellationToken)
    {
        // TODO: persist notification preference / trigger CRM hand-off.
        // For MVP-0 we acknowledge; future: write to user-notifications table / send email.
        _ = message;
        return Task.CompletedTask;
    }
}
