using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles the <c>sales.quotation.sent</c> outbox message.
/// Records the quotation send event for CRM and audit trails; currently a no-op
/// that satisfies the dispatcher so the outbox entry is not skipped.
/// </summary>
internal sealed class QuotationSentOutboxHandler : IOutboxHandler
{
    public string MessageType => "sales.quotation.sent";

    public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        // TODO: persist send audit record / trigger email notification
        // For MVP-0 we simply acknowledge; future: write to user-notifications / send email.
        return Task.CompletedTask;
    }
}
