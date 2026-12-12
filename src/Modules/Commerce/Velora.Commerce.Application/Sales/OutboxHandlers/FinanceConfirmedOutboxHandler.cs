using System.Text.Json;
using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Application.Sales.OutboxHandlers;

/// <summary>
/// Handles <c>sales.finance.confirmed</c>: starts the order saga by creating the
/// order (VEL-year-number), its timeline seed and the vehicle-reservation request
/// event. Business-idempotent: a redelivery after a transient failure re-runs
/// safely, and a duplicate delivery after success is a no-op (unique quotation).
/// </summary>
internal sealed class FinanceConfirmedOutboxHandler(IOrderSagaService saga) : IOutboxHandler
{
    public string MessageType => "sales.finance.confirmed";

    public async Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        var quotationId = RequiredGuid(message.Payload, "quotationId");
        await saga.HandleFinanceConfirmedAsync(quotationId, cancellationToken);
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
