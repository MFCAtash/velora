using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Periodically runs <see cref="OutboxProcessor"/> over a per-scope <see cref="IOutboxRelaySource"/>.
/// Safe under multiple workers because claiming is atomic (lease + <c>SKIP LOCKED</c>).
/// </summary>
/// <remarks>
/// Each pass drains up to <see cref="MaxBatchesPerPass"/> batches so bursts are handled faster than
/// one batch per poll. Failures (usually a database outage during startup) back off exponentially
/// up to one minute instead of flooding the log.
/// </remarks>
public sealed class OutboxRelayHostedService(
    IServiceScopeFactory scopeFactory,
    ILogger<OutboxRelayHostedService> logger,
    OutboxProcessorOptions options,
    IConfiguration configuration) : BackgroundService
{
    private const int MaxBatchesPerPass = 10;
    private static readonly TimeSpan MaxErrorBackoff = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // The relay is opt-out (`Outbox:Enabled=false`); missing means enabled.
        // The registration-time check in DurableMessagingExtensions only sees configuration
        // available when services are registered; hosts that merge configuration later
        // (e.g. integration-test overrides) are honoured by re-reading here, at host start.
        if (configuration["Outbox:Enabled"] is { } raw && bool.TryParse(raw, out var enabled) && !enabled)
        {
            logger.LogInformation("Outbox relay disabled by configuration; not polling.");
            return;
        }

        using var timer = new PeriodicTimer(options.PollInterval);
        var errorBackoff = TimeSpan.Zero;

        do
        {
            try
            {
                var claimed = await DrainAsync(stoppingToken).ConfigureAwait(false);
                errorBackoff = TimeSpan.Zero;
                if (claimed == 0)
                {
                    continue;
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                errorBackoff = errorBackoff == TimeSpan.Zero
                    ? options.PollInterval
                    : TimeSpan.FromTicks(Math.Min(errorBackoff.Ticks * 2, MaxErrorBackoff.Ticks));
                logger.LogError(ex, "Outbox relay pass failed; retrying in {DelaySeconds}s.", errorBackoff.TotalSeconds);

                try
                {
                    await Task.Delay(errorBackoff, stoppingToken).ConfigureAwait(false);
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                {
                    break;
                }
            }
        }
        while (await WaitForNextTickAsync(timer, stoppingToken).ConfigureAwait(false));
    }

    private async Task<int> DrainAsync(CancellationToken cancellationToken)
    {
        var totalClaimed = 0;

        for (var batch = 0; batch < MaxBatchesPerPass; batch++)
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
                options);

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

    private static async Task<bool> WaitForNextTickAsync(PeriodicTimer timer, CancellationToken stoppingToken)
    {
        try
        {
            return await timer.WaitForNextTickAsync(stoppingToken).ConfigureAwait(false);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            return false;
        }
    }
}
