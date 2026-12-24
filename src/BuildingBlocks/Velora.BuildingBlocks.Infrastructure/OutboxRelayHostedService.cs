using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Periodically runs <see cref="OutboxProcessor"/> over a per-scope <see cref="IOutboxRelaySource"/>.
/// Safe under multiple workers because claiming is atomic (lease + <c>SKIP LOCKED</c>).
/// </summary>
/// <remarks>
/// Each pass drains up to <see cref="OutboxRelayRunner.MaxBatchesPerPass"/> batches so bursts are
/// handled faster than one batch per poll. Failures (usually a database outage during startup) back
/// off exponentially up to one minute instead of flooding the log.
/// This timer is only registered when <c>Outbox:RelayMode</c> is <c>HostedService</c>; the Hangfire
/// mode schedules the same <see cref="OutboxRelayRunner"/> as a single recurring dispatcher job.
/// </remarks>
public sealed class OutboxRelayHostedService(
    OutboxRelayRunner runner,
    ILogger<OutboxRelayHostedService> logger,
    OutboxProcessorOptions options,
    IConfiguration configuration) : BackgroundService
{
    private static readonly TimeSpan MaxErrorBackoff = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // The relay is opt-out (`Outbox:Enabled=false`); missing means enabled.
        // The registration-time check in DurableMessagingExtensions only sees configuration
        // available when services are registered; hosts that merge configuration later
        // (e.g. integration-test overrides) are honoured by re-reading here, at host start.
        if (!OutboxRelayConfiguration.IsEnabled(configuration))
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
                var claimed = await runner.DrainAsync(cancellationToken: stoppingToken).ConfigureAwait(false);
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
