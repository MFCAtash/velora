using Velora.BuildingBlocks.Application;
using Velora.Commerce.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>sales.quotation.rejected</c>. Records the rejection for CRM and audit
/// trails; currently a no-op that satisfies the dispatcher so the outbox entry is acknowledged.
/// </summary>
internal sealed class QuotationRejectedOutboxHandler()
    : TypedOutboxHandler<QuotationRejected>(QuotationRejected.MessageType)
{
    public override Task HandleAsync(QuotationRejected message, CancellationToken cancellationToken)
    {
        // TODO: persist reject audit record / trigger CRM stage transition.
        _ = message;
        return Task.CompletedTask;
    }
}
