using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Settings for the Hangfire outbox adapter (<c>Outbox:Hangfire</c>). Hangfire schedules only the
/// single <see cref="OutboxHangfireJob"/> recurring dispatcher; outbox rows are never turned into
/// one Hangfire job each.
/// </summary>
public sealed partial record OutboxHangfireOptions
{
    /// <summary>Five-field cron expression (Hangfire has no seconds granularity; dispatcher is UTC).</summary>
    public string Cron { get; init; } = "* * * * *";

    /// <summary>Dedicated Hangfire queue consumed only by the outbox dispatcher server.</summary>
    public string QueueName { get; init; } = "outbox";

    /// <summary>PostgreSQL schema owned by Hangfire (tables are created on first start).</summary>
    public string SchemaName { get; init; } = "hangfire";

    /// <summary>Worker count for the isolated Hangfire server; one worker serialises dispatcher passes.</summary>
    public int WorkerCount { get; init; } = 1;

    /// <summary>
    /// Batches a single dispatcher occurrence may drain. A bounded loop prevents a huge backlog
    /// from keeping the single Hangfire worker occupied indefinitely.
    /// </summary>
    public int MaxBatchesPerPass { get; init; } = 100;

    public static OutboxHangfireOptions FromConfiguration(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var configured = configuration.GetSection("Outbox:Hangfire").Get<OutboxHangfireOptions>()
            ?? new OutboxHangfireOptions();
        var cron = string.IsNullOrWhiteSpace(configured.Cron) ? "* * * * *" : configured.Cron.Trim();
        var queueName = string.IsNullOrWhiteSpace(configured.QueueName)
            ? "outbox"
            : configured.QueueName.Trim().ToLowerInvariant();
        if (!QueueNamePattern().IsMatch(queueName))
        {
            throw new InvalidOperationException(
                $"Outbox:Hangfire:QueueName '{configured.QueueName}' is invalid; use lowercase letters, digits, '_' or '-'.");
        }

        var schemaName = string.IsNullOrWhiteSpace(configured.SchemaName)
            ? "hangfire"
            : configured.SchemaName.Trim();
        if (!SchemaNamePattern().IsMatch(schemaName))
        {
            throw new InvalidOperationException(
                $"Outbox:Hangfire:SchemaName '{configured.SchemaName}' is invalid; use letters, digits or '_' (starting with a letter or '_').");
        }

        var workerCount = Math.Clamp(configured.WorkerCount <= 0 ? 1 : configured.WorkerCount, 1, 20);
        var maxBatches = Math.Clamp(configured.MaxBatchesPerPass <= 0 ? 1 : configured.MaxBatchesPerPass, 1, 1000);

        return configured with
        {
            Cron = cron,
            QueueName = queueName,
            SchemaName = schemaName,
            WorkerCount = workerCount,
            MaxBatchesPerPass = maxBatches,
        };
    }

    [GeneratedRegex("^[a-z0-9_-]+$", RegexOptions.CultureInvariant)]
    private static partial Regex QueueNamePattern();

    [GeneratedRegex("^[A-Za-z_][A-Za-z0-9_]*$", RegexOptions.CultureInvariant)]
    private static partial Regex SchemaNamePattern();
}
