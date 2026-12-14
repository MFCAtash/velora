using Velora.BuildingBlocks.Application;
using Velora.Commerce.Contracts.Events;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>sales.finance.confirmed</c>: starts the order saga by creating the
/// order (VEL-year-number), its timeline seed and the vehicle-reservation request
/// event. Business-idempotent: a redelivery after a transient failure re-runs
/// safely, and a duplicate delivery after success is a no-op (unique quotation).
/// </summary>
internal sealed class FinanceConfirmedOutboxHandler(IOrderSagaService saga)
    : TypedOutboxHandler<FinanceConfirmed>(FinanceConfirmed.MessageType)
{
    public override async Task HandleAsync(FinanceConfirmed message, CancellationToken cancellationToken)
    {
        await saga.HandleFinanceConfirmedAsync(message.QuotationId, cancellationToken);
    }
}
