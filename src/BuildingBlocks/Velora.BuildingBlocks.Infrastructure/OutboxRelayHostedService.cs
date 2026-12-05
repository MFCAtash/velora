using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Periodically runs <see cref="OutboxProcessor"/> over a per-scope <see cref="IOutboxRelaySource"/>.
/// Registered only when an <see cref="IOutboxRelaySource"/> (e.g. EF Core SKIP LOCKED, ADR-017)
/// is provided. Safe under multiple workers because claiming is atomic. (Production jobs may use
/// Hangfire instead; this is the dependency-free relay.)
/// </summary>
public sealed class OutboxRelayHostedService(
    IServiceScopeFactory scopeFactory,
    ILogger<OutboxRelayHostedService> logger,
    OutboxProcessorOptions options,
    TimeSpan? interval = null) : BackgroundService
{
    private readonly TimeSpan _interval = interval ?? TimeSpan.FromSeconds(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var source = scope.ServiceProvider.GetService<IOutboxRelaySource>();
                if (source is not null)
                {
                    var processor = new OutboxProcessor(
                        source,
                        scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>(),
                        scope.ServiceProvider.GetRequiredService<Domain.IClock>(),
                        scope.ServiceProvider.GetRequiredService<ILogger<OutboxProcessor>>(),
                        options);

                    var result = await processor.ProcessBatchAsync(stoppingToken).ConfigureAwait(false);
                    if (result.Claimed > 0)
                    {
                        logger.LogInformation(
                            "Outbox relay: claimed={Claimed} processed={Processed} failed={Failed} deadLetter={DeadLettered}",
                            result.Claimed, result.Processed, result.Failed, result.DeadLettered);
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Outbox relay iteration failed.");
            }

            try
            {
                await Task.Delay(_interval, stoppingToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }
}
