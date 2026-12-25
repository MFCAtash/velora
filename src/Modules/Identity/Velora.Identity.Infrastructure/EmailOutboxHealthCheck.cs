using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// Reports email-outbox backlog. A stuck queue or any dead-letter degrades readiness without
/// pretending the API is down (a transient relay outage is usually recoverable).
/// </summary>
public sealed class EmailOutboxHealthCheck(
    IdentityDbContext db,
    IClock clock,
    IOptions<EmailOptions> options) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var pending = await db.EmailOutbox
            .CountAsync(x => x.SentAt == null && x.DeadLetteredAt == null, cancellationToken)
            .ConfigureAwait(false);
        var deadLettered = await db.EmailOutbox
            .CountAsync(x => x.DeadLetteredAt != null, cancellationToken)
            .ConfigureAwait(false);
        var oldestPending = await db.EmailOutbox
            .Where(x => x.SentAt == null && x.DeadLetteredAt == null)
            .MinAsync(x => (DateTimeOffset?)x.CreatedAt, cancellationToken)
            .ConfigureAwait(false);

        var now = clock.UtcNow;
        var oldestPendingAge = oldestPending is { } oldestRow && now > oldestRow
            ? now - oldestRow
            : TimeSpan.Zero;
        VeloraDiagnostics.SetEmailOutboxBacklog(pending, deadLettered, oldestPendingAge);

        var data = new Dictionary<string, object>
        {
            ["pending"] = pending,
            ["deadLettered"] = deadLettered,
            ["oldestPendingAt"] = oldestPending?.ToString("O") ?? "none"
        };

        var warningAfter = options.Value.Health.PendingWarningAfter > TimeSpan.Zero
            ? options.Value.Health.PendingWarningAfter
            : TimeSpan.FromMinutes(5);
        var deadLetterWarning = Math.Max(1, options.Value.Health.DeadLetterWarningCount);
        var backlogTooOld = oldestPending is { } oldest && now - oldest > warningAfter;

        if (deadLettered >= deadLetterWarning || backlogTooOld)
        {
            return HealthCheckResult.Degraded(
                "Email outbox has dead-lettered messages or an old pending backlog.",
                exception: null,
                data: data);
        }

        return HealthCheckResult.Healthy("Email outbox is within thresholds.", data);
    }
}
