using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Application;

/// <summary>
/// Runs an inbound integration-event handler at most once per <c>(consumer, messageId)</c>.
/// </summary>
/// <remarks>
/// The inbox row is inserted <em>before</em> the handler runs; a duplicate delivery returns
/// <see langword="false"/> immediately. If the handler throws it is marked <c>Failed</c> and the
/// exception is rethrown so the transport can redeliver (the next attempt is a duplicate, so
/// operations must be idempotent). This is the consumer half of ADR-017.
/// </remarks>
public sealed class InboxConsumer(IInboxStore store, IClock clock)
{
    public async Task<bool> HandleOnceAsync(
        string consumer,
        Guid messageId,
        string type,
        Func<CancellationToken, Task> handler,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(consumer);
        ArgumentException.ThrowIfNullOrWhiteSpace(type);
        ArgumentNullException.ThrowIfNull(handler);

        var isFirstDelivery = await store
            .TryBeginAsync(consumer, messageId, type, clock.UtcNow, cancellationToken)
            .ConfigureAwait(false);

        if (!isFirstDelivery)
        {
            return false;
        }

        try
        {
            await handler(cancellationToken).ConfigureAwait(false);
            await store
                .MarkProcessedAsync(consumer, messageId, clock.UtcNow, cancellationToken)
                .ConfigureAwait(false);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            await store
                .MarkFailedAsync(consumer, messageId, Truncate(ex.Message), cancellationToken)
                .ConfigureAwait(false);
            throw;
        }
    }

    private static string Truncate(string value)
        => value.Length <= 2000 ? value : value[..2000];
}
