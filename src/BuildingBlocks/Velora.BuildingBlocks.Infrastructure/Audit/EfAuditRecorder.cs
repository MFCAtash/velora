using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Appends explicit audit events (security category) to the shared table through a module DbContext
/// that maps it. Mirrors the outbox pattern: the abstraction lives in Application, the EF writer here.
/// </summary>
public sealed class EfAuditRecorder<TContext>(TContext dbContext, IClock clock) : IAuditRecorder
    where TContext : DbContext, IAuditDbContext
{
    public async Task RecordAsync(AuditRecord record, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(record);

        var previousHash = await dbContext.AuditEntries
            .AsNoTracking()
            .OrderByDescending(x => x.Id)
            .Select(x => x.EventHash)
            .FirstOrDefaultAsync(cancellationToken)
            .ConfigureAwait(false) ?? string.Empty;

        var entry = new AuditEntry
        {
            OccurredAt = clock.UtcNow,
            Category = record.Category,
            Module = record.Module,
            ActorUserId = record.ActorUserId,
            ActorLabel = record.ActorLabel,
            Action = record.Action,
            Resource = record.Resource,
            ResourceId = record.ResourceId,
            Outcome = record.Outcome,
            CorrelationId = record.CorrelationId,
            IpAddress = record.IpAddress,
            Changes = record.Changes is { Count: > 0 } ? OutboxJson.Serialize(record.Changes) : null,
            PreviousHash = previousHash,
        };
        entry.EventHash = AuditHashChain.Compute(entry);

        dbContext.AuditEntries.Add(entry);
        await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
    }
}
