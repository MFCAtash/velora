using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Periodic retention purge for terminal outbox rows (F5B). Processed rows older than
/// <see cref="OutboxRetentionOptions.ProcessedRetentionDays"/> and dead-lettered rows older than
/// <see cref="OutboxRetentionOptions.DeadLetterRetentionDays"/> are deleted in bounded batches.
/// Disabled when <c>Outbox:Enabled=false</c> or <c>Outbox:Retention:Enabled=false</c>.
/// </summary>
public sealed class OutboxRetentionHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<OutboxRetentionHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Re-read configuration at host start, matching OutboxRelayHostedService, so late-bound
        // test/host overrides are honoured.
        if (!OutboxRelayConfiguration.IsEnabled(configuration))
        {
            logger.LogInformation("Outbox retention disabled with the relay (Outbox:Enabled=false).");
            return;
        }

        var options = ReadOptions(configuration.GetSection("Outbox:Retention"));
        if (!options.Enabled)
        {
            logger.LogInformation("Outbox retention disabled by configuration.");
            return;
        }

        using var timer = new PeriodicTimer(options.Interval);
        do
        {
            try
            {
                await PurgeOnceAsync(options, stoppingToken).ConfigureAwait(false);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Outbox retention purge failed; will retry on the next interval.");
            }
        }
        while (await WaitAsync(timer, stoppingToken).ConfigureAwait(false));
    }

    private async Task PurgeOnceAsync(OutboxRetentionOptions options, CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();
        var store = scope.ServiceProvider.GetService<IOutboxAdminStore>();
        if (store is null)
        {
            return;
        }

        var clock = scope.ServiceProvider.GetRequiredService<IClock>();
        var now = clock.UtcNow;
        var result = await store.PurgeAsync(
            now.AddDays(-options.ProcessedRetentionDays),
            now.AddDays(-options.DeadLetterRetentionDays),
            options.BatchSize,
            cancellationToken).ConfigureAwait(false);

        if (result.ProcessedDeleted > 0 || result.DeadLetterDeleted > 0)
        {
            logger.LogInformation(
                "Outbox retention purged processed={Processed} deadLetters={DeadLetters}.",
                result.ProcessedDeleted,
                result.DeadLetterDeleted);
        }
    }

    /// <summary>Binds/clamps retention options; invalid or non-positive values fall back to safe defaults.</summary>
    public static OutboxRetentionOptions ReadOptions(IConfigurationSection section)
    {
        var fallback = new OutboxRetentionOptions();
        var interval = TimeSpan.TryParse(section["Interval"], out var parsed) && parsed > TimeSpan.Zero
            ? parsed
            : fallback.Interval;
        return new OutboxRetentionOptions
        {
            Enabled = !bool.TryParse(section["Enabled"], out var enabled) || enabled,
            ProcessedRetentionDays = PositiveOrDefault(section.GetValue<int?>("ProcessedRetentionDays"), fallback.ProcessedRetentionDays),
            DeadLetterRetentionDays = PositiveOrDefault(section.GetValue<int?>("DeadLetterRetentionDays"), fallback.DeadLetterRetentionDays),
            BatchSize = Math.Clamp(section.GetValue<int?>("BatchSize") ?? fallback.BatchSize, 1, 5000),
            Interval = interval,
        };
    }

    private static int PositiveOrDefault(int? value, int fallback) => value is > 0 ? value.Value : fallback;

    private static async Task<bool> WaitAsync(PeriodicTimer timer, CancellationToken stoppingToken)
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
