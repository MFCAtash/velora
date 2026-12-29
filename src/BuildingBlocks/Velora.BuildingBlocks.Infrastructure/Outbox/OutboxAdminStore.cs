using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// EF-backed outbox operator store (F5B). Reads/counts rows from the shared
/// <c>infra.outbox_messages</c> table, replays dead letters with a fresh retry budget and
/// purges terminal rows beyond the configured retention. No payload is logged.
/// </summary>
public sealed class EfOutboxAdminStore<TContext>(TContext dbContext, IClock clock) : IOutboxAdminStore
    where TContext : DbContext, IOutboxDbContext
{
    public async Task<OutboxStats> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var query = dbContext.OutboxMessages.AsNoTracking();
        var pending = await query
            .CountAsync(m => m.ProcessedAt == null && m.DeadLetteredAt == null, cancellationToken)
            .ConfigureAwait(false);
        var retrying = await query
            .CountAsync(m => m.ProcessedAt == null && m.DeadLetteredAt == null && m.Attempts > 0, cancellationToken)
            .ConfigureAwait(false);
        var deadLettered = await query
            .CountAsync(m => m.DeadLetteredAt != null, cancellationToken)
            .ConfigureAwait(false);
        var processed = await query
            .CountAsync(m => m.ProcessedAt != null, cancellationToken)
            .ConfigureAwait(false);
        var oldest = await query
            .Where(m => m.ProcessedAt == null && m.DeadLetteredAt == null)
            .OrderBy(m => m.OccurredAt)
            .Select(m => (DateTimeOffset?)m.OccurredAt)
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false);

        var oldestAge = oldest is null ? TimeSpan.Zero : clock.UtcNow - oldest.Value;
        VeloraDiagnostics.SetOutboxBacklog(pending, deadLettered, oldestAge);
        return new OutboxStats(pending, retrying, deadLettered, processed, oldest);
    }

    public async Task<IReadOnlyList<OutboxMessageView>> ListDeadLettersAsync(
        int take = 50,
        CancellationToken cancellationToken = default)
    {
        var limit = Math.Clamp(take, 1, 200);
        var rows = await dbContext.OutboxMessages
            .AsNoTracking()
            .Where(m => m.DeadLetteredAt != null)
            .OrderByDescending(m => m.DeadLetteredAt)
            .Take(limit)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        return rows.Select(ToView).ToList();
    }

    public async Task<IReadOnlyList<OutboxMessageView>> ListDeferredAsync(
        int take = 50,
        CancellationToken cancellationToken = default)
    {
        var limit = Math.Clamp(take, 1, 200);
        var rows = await dbContext.OutboxMessages
            .AsNoTracking()
            .Where(m => m.ProcessedAt == null && m.DeadLetteredAt == null && m.NextAttemptAt != null)
            .OrderBy(m => m.NextAttemptAt)
            .Take(limit)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        return rows.Select(ToView).ToList();
    }

    public async Task<OutboxMessageView?> GetAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var row = await dbContext.OutboxMessages
            .AsNoTracking()
            .FirstOrDefaultAsync(m => m.Id == id, cancellationToken)
            .ConfigureAwait(false);
        return row is null ? null : ToView(row);
    }

    public async Task<bool> ReplayAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var updated = await dbContext.OutboxMessages
            .Where(m => m.Id == id && m.DeadLetteredAt != null)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(m => m.DeadLetteredAt, (DateTimeOffset?)null)
                    .SetProperty(m => m.Attempts, 0)
                    .SetProperty(m => m.NextAttemptAt, (DateTimeOffset?)now)
                    .SetProperty(m => m.LastError, (string?)null)
                    .SetProperty(m => m.LockedUntil, (DateTimeOffset?)null)
                    .SetProperty(m => m.LockedBy, (string?)null),
                cancellationToken)
            .ConfigureAwait(false);
        return updated == 1;
    }

    public async Task<OutboxPurgeResult> PurgeAsync(
        DateTimeOffset processedBefore,
        DateTimeOffset deadLetteredBefore,
        int batchSize,
        CancellationToken cancellationToken = default)
    {
        var limit = Math.Clamp(batchSize, 1, 5000);
        var processedIds = await dbContext.OutboxMessages
            .Where(m => m.ProcessedAt != null && m.ProcessedAt < processedBefore)
            .OrderBy(m => m.ProcessedAt)
            .Select(m => m.Id)
            .Take(limit)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var processedDeleted = processedIds.Count == 0
            ? 0
            : await dbContext.OutboxMessages
                .Where(m => processedIds.Contains(m.Id))
                .ExecuteDeleteAsync(cancellationToken)
                .ConfigureAwait(false);

        var deadIds = await dbContext.OutboxMessages
            .Where(m => m.DeadLetteredAt != null && m.DeadLetteredAt < deadLetteredBefore)
            .OrderBy(m => m.DeadLetteredAt)
            .Select(m => m.Id)
            .Take(limit)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var deadDeleted = deadIds.Count == 0
            ? 0
            : await dbContext.OutboxMessages
                .Where(m => deadIds.Contains(m.Id))
                .ExecuteDeleteAsync(cancellationToken)
                .ConfigureAwait(false);

        return new OutboxPurgeResult(processedDeleted, deadDeleted);
    }

    private static OutboxMessageView ToView(OutboxMessage m) => new(
        m.Id,
        m.Module,
        m.Type,
        m.Payload,
        m.OccurredAt,
        m.Attempts,
        m.NextAttemptAt,
        m.DeadLetteredAt,
        m.ProcessedAt,
        m.LastError,
        m.CorrelationId,
        m.CausationId);
}
