using Hangfire;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Recurring Hangfire dispatcher for the transactional outbox. A single scheduled job runs
/// <see cref="OutboxRelayRunner"/> (which claims via <c>FOR UPDATE SKIP LOCKED</c> + lease);
/// Hangfire never creates one job per outbox message.
/// </summary>
public sealed class OutboxHangfireJob(
    OutboxRelayRunner runner,
    OutboxHangfireOptions options,
    IConfiguration configuration,
    ILogger<OutboxHangfireJob> logger)
{
    public const string RecurringJobId = "outbox-dispatcher";

    [AutomaticRetry(Attempts = 3)]
    public async Task ExecuteAsync()
    {
        if (!OutboxRelayConfiguration.IsEnabled(configuration))
        {
            logger.LogInformation("Outbox Hangfire dispatcher skipped because Outbox:Enabled is false.");
            return;
        }

        var claimed = await runner
            .DrainAsync(options.MaxBatchesPerPass)
            .ConfigureAwait(false);
        if (claimed > 0 && logger.IsEnabled(LogLevel.Information))
        {
            logger.LogInformation("Hangfire outbox dispatcher pass finished; claimed={Claimed}.", claimed);
        }
    }
}

/// <summary>
/// Registers/updates the single recurring outbox dispatcher job after the host (and Hangfire
/// PostgreSQL storage schema) starts. Idempotent across restarts and replicas.
/// </summary>
public sealed class OutboxHangfireJobRegistrar(
    IRecurringJobManager recurringJobManager,
    OutboxHangfireOptions options,
    ILogger<OutboxHangfireJobRegistrar> logger) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken)
    {
        // Hangfire.PostgreSql 1.21.1 still persists the recurring-job "Queue" hash field from
        // RecurringJobOptions.QueueName (marked obsolete in Hangfire.Core 1.8.25, which otherwise
        // stores the explicit queue argument on the Job itself). Set both so the stored hash, the
        // triggered job and the isolated server queue all agree on the configured outbox queue.
#pragma warning disable CS0618
        var recurringJobOptions = new RecurringJobOptions
        {
            TimeZone = TimeZoneInfo.Utc,
            QueueName = options.QueueName,
        };
#pragma warning restore CS0618

        recurringJobManager.AddOrUpdate<OutboxHangfireJob>(
            OutboxHangfireJob.RecurringJobId,
            options.QueueName,
            outbox => outbox.ExecuteAsync(),
            options.Cron,
            recurringJobOptions);

        logger.LogInformation(
            "Hangfire recurring outbox dispatcher {JobId} registered (cron={Cron}, queue={Queue}, schema={Schema}).",
            OutboxHangfireJob.RecurringJobId,
            options.Cron,
            options.QueueName,
            options.SchemaName);

        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
