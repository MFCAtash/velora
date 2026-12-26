using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.HealthChecks;

/// <summary>Thresholds (seconds) for outbox lag/dead-letter alerting.</summary>
public sealed record OutboxHealthOptions
{
    /// <summary>Oldest undelivered message age that still counts as healthy.</summary>
    public int DegradedAfterSeconds { get; init; } = 60;

    /// <summary>Oldest undelivered message age that makes readiness fail.</summary>
    public int UnhealthyAfterSeconds { get; init; } = 600;

    /// <summary>Dead-lettered rows that make readiness fail (0 = any).</summary>
    public int UnhealthyDeadLetterCount { get; init; } = 1;
}

/// <summary>
/// Readiness check for the transactional outbox: reports pending backlog age and dead-letter count.
/// Uses only aggregate numbers (no payloads), so it is safe to expose on <c>/health/ready</c>.
/// </summary>
public sealed class OutboxHealthCheck<TContext>(TContext dbContext, IClock clock, OutboxHealthOptions options)
    : IHealthCheck
    where TContext : DbContext, IOutboxDbContext
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var now = clock.UtcNow;
            var pending = dbContext.Set<Outbox.OutboxMessage>()
                .Where(m => m.ProcessedAt == null && m.DeadLetteredAt == null);

            var pendingCount = await pending.CountAsync(cancellationToken).ConfigureAwait(false);
            // ORDER BY + LIMIT is portable across providers and rides the partial pending index.
            var oldest = await pending
                .OrderBy(m => m.OccurredAt)
                .Select(m => (DateTimeOffset?)m.OccurredAt)
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);

            var deadLetters = await dbContext.Set<Outbox.OutboxMessage>()
                .CountAsync(m => m.DeadLetteredAt != null, cancellationToken)
                .ConfigureAwait(false);

            var lag = oldest is null ? TimeSpan.Zero : now - oldest.Value;
            VeloraDiagnostics.SetOutboxBacklog(pendingCount, deadLetters, lag);
            var data = new Dictionary<string, object>
            {
                ["pending"] = pendingCount,
                ["oldestSeconds"] = (int)lag.TotalSeconds,
                ["deadLetters"] = deadLetters
            };

            if (deadLetters >= options.UnhealthyDeadLetterCount || lag.TotalSeconds >= options.UnhealthyAfterSeconds)
            {
                return HealthCheckResult.Unhealthy(
                    $"Outbox backlog is unhealthy (oldest {lag.TotalSeconds:F0}s, dead letters {deadLetters}).",
                    data: data);
            }

            if (lag.TotalSeconds >= options.DegradedAfterSeconds)
            {
                return HealthCheckResult.Degraded(
                    $"Outbox backlog is growing (oldest {lag.TotalSeconds:F0}s).",
                    data: data);
            }

            return HealthCheckResult.Healthy("Outbox is draining.", data);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return HealthCheckResult.Unhealthy("Outbox health check failed.", ex);
        }
    }
}
