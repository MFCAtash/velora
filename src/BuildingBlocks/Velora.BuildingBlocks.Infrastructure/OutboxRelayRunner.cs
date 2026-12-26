using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Drains outbox batches using a fresh DI scope per batch (at most <paramref name="maxBatches"/>).
/// Shared by the in-process timer relay and the Hangfire recurring dispatcher so both modes apply
/// the same claiming, retry and logging rules.
/// </summary>
public sealed class OutboxRelayRunner(
    IServiceScopeFactory scopeFactory,
    OutboxProcessorOptions options,
    ILogger<OutboxRelayRunner> logger)
{
    public const int MaxBatchesPerPass = 10;

    /// <summary>Runs one relay pass and returns how many rows were claimed.</summary>
    public async Task<int> DrainAsync(
        int maxBatches = MaxBatchesPerPass,
        CancellationToken cancellationToken = default)
    {
        var totalClaimed = 0;

        for (var batch = 0; batch < maxBatches; batch++)
        {
            using var scope = scopeFactory.CreateScope();
            var source = scope.ServiceProvider.GetService<IOutboxRelaySource>();
            if (source is null)
            {
                return totalClaimed;
            }

            var processor = new OutboxProcessor(
                source,
                scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>(),
                scope.ServiceProvider.GetRequiredService<IClock>(),
                scope.ServiceProvider.GetRequiredService<ILogger<OutboxProcessor>>(),
                options,
                scope.ServiceProvider.GetService<IOutboxFailureInjector>());

            var result = await processor.ProcessBatchAsync(cancellationToken).ConfigureAwait(false);
            totalClaimed += result.Claimed;

            if (result.Claimed > 0 && logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation(
                    "Outbox relay: claimed={Claimed} processed={Processed} failed={Failed} deadLetter={DeadLettered}",
                    result.Claimed, result.Processed, result.Failed, result.DeadLettered);
            }

            if (result.Claimed < options.BatchSize)
            {
                break;
            }
        }

        return totalClaimed;
    }
}
