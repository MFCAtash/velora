using Velora.BuildingBlocks.Application;
using Velora.Commerce.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>sales.quotation.accepted</c>. Records the acceptance for CRM and audit
/// trails; currently a no-op that satisfies the dispatcher so the outbox entry is acknowledged.
/// </summary>
internal sealed class QuotationAcceptedOutboxHandler()
    : TypedOutboxHandler<QuotationAccepted>(QuotationAccepted.MessageType)
{
    public override Task HandleAsync(QuotationAccepted message, CancellationToken cancellationToken)
    {
        // TODO: persist accept audit record / trigger CRM stage transition.
        _ = message;
        return Task.CompletedTask;
    }
}
