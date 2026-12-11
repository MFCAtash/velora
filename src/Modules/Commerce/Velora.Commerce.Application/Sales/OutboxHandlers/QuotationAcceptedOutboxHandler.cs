using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles the <c>sales.quotation.accepted</c> outbox message.
/// Records the quotation acceptance event for CRM and audit trails; currently a no-op
/// that satisfies the dispatcher so the outbox entry is not skipped.
/// </summary>
internal sealed class QuotationAcceptedOutboxHandler : IOutboxHandler
{
    public string MessageType => "sales.quotation.accepted";

    public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        // TODO: persist accept audit record / trigger CRM stage transition
        // For MVP-0 we simply acknowledge; future: update purchase request status, write notification.
        return Task.CompletedTask;
    }
}
