using System.Diagnostics;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Claims a batch from the transactional outbox, dispatches each message to its handler,
/// marks processed, retries with exponential backoff, and dead-letters after MaxAttempts.
/// Claiming is provider-specific (production uses PostgreSQL SKIP LOCKED); dispatch + state
/// transitions here are provider-agnostic and unit-tested.
/// </summary>
public sealed class OutboxProcessor(
    IOutboxRelaySource source,
    IOutboxDispatcher dispatcher,
    IClock clock,
    ILogger<OutboxProcessor> logger,
    OutboxProcessorOptions options,
    IOutboxFailureInjector? failureInjector = null)
{
    public async Task<OutboxProcessResult> ProcessBatchAsync(CancellationToken cancellationToken = default)
    {
        using var activity = VeloraDiagnostics.ActivitySource.StartActivity("outbox.process_batch");
        var started = Stopwatch.GetTimestamp();

        var now = clock.UtcNow;
        var batch = await source.ClaimBatchAsync(options.BatchSize, now, cancellationToken).ConfigureAwait(false);
        activity?.SetTag("outbox.claimed", batch.Count);

        var processed = 0;
        var failed = 0;
        var deadLettered = 0;

        foreach (var message in batch)
        {
            cancellationToken.ThrowIfCancellationRequested();

            try
            {
                if (failureInjector?.ShouldFail(message) == true)
                {
                    throw new InvalidOperationException(
                        $"Injected outbox failure for {message.Type} (attempt {message.Attempts + 1}).");
                }

                await dispatcher.DispatchAsync(message, cancellationToken).ConfigureAwait(false);
                await source.MarkProcessedAsync(message.Id, clock.UtcNow, cancellationToken).ConfigureAwait(false);
                processed++;
                VeloraDiagnostics.OutboxProcessed.Add(1, new KeyValuePair<string, object?>("module", message.Module));
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                var attempts = message.Attempts + 1;
                var deadLetter = attempts >= options.MaxAttempts;
                var nextAttemptAt = deadLetter
                    ? DateTimeOffset.MaxValue
                    : clock.UtcNow + Backoff(attempts, options);

                logger.LogWarning(
                    ex,
                    "Outbox message {MessageId} ({Type}) failed (attempt {Attempts}); deadLetter={DeadLetter}",
                    message.Id,
                    message.Type,
                    attempts,
                    deadLetter);

                await source.MarkFailedAsync(
                    message.Id,
                    SafeError(ex),
                    attempts,
                    nextAttemptAt,
                    deadLetter,
                    cancellationToken).ConfigureAwait(false);

                failed++;
                VeloraDiagnostics.OutboxFailed.Add(1, new KeyValuePair<string, object?>("module", message.Module));
                if (deadLetter)
                {
                    deadLettered++;
                    VeloraDiagnostics.OutboxDeadLettered.Add(1, new KeyValuePair<string, object?>("module", message.Module));
                }
            }
        }

        VeloraDiagnostics.OutboxBatchDuration.Record(Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        activity?.SetTag("outbox.processed", processed);
        activity?.SetTag("outbox.failed", failed);

        return new OutboxProcessResult(batch.Count, processed, failed, deadLettered);
    }

    public static TimeSpan Backoff(int attempts, OutboxProcessorOptions options)
    {
        // exponential with cap: base * 2^(attempts-1), capped at MaxRetryDelay
        var exponent = Math.Max(0, attempts - 1);
        var scaledTicks = options.BaseRetryDelay.Ticks * Math.Pow(2, exponent);
        var capped = Math.Min(scaledTicks, options.MaxRetryDelay.Ticks);
        return TimeSpan.FromTicks((long)capped);
    }

    private static string SafeError(Exception ex)
    {
        var message = $"{ex.GetType().Name}: {ex.Message}";
        return message.Length <= 2000 ? message : message[..2000];
    }
}

/// <summary>Routes by message type to the matching <see cref="IOutboxHandler"/>; unknown types are logged + skipped as processed.</summary>
public sealed class OutboxDispatcher(IEnumerable<IOutboxHandler> handlers, ILogger<OutboxDispatcher> logger) : IOutboxDispatcher
{
    private readonly Dictionary<string, IOutboxHandler> _byType =
        handlers.GroupBy(h => h.MessageType, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

    public async Task DispatchAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
    {
        if (!_byType.TryGetValue(message.Type, out var handler))
        {
            // No consumer for this event yet; do not block the outbox. Log and treat as handled.
            if (logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation("No outbox handler for type {Type}; marking processed.", message.Type);
            }

            return;
        }

        await handler.HandleAsync(message, cancellationToken).ConfigureAwait(false);
    }
}

