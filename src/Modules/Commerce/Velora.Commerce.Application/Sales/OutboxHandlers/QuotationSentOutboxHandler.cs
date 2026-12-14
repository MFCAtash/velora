using Velora.BuildingBlocks.Application;
using Velora.Commerce.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>sales.quotation.sent</c>. Records the send event for CRM and audit trails;
/// currently a no-op that satisfies the dispatcher so the outbox entry is acknowledged.
/// </summary>
internal sealed class QuotationSentOutboxHandler()
    : TypedOutboxHandler<QuotationSent>(QuotationSent.MessageType)
{
    public override Task HandleAsync(QuotationSent message, CancellationToken cancellationToken)
    {
        // TODO: persist send audit record / trigger email notification.
        _ = message;
        return Task.CompletedTask;
    }
}
