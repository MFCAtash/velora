using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Read-only EF query over the shared append-only audit table (ADR-019). The write path is
/// <see cref="IAuditRecorder"/>; this type never mutates. Results are newest-first and paged.
/// </summary>
public sealed class EfAuditQuery<TContext>(TContext dbContext) : IAuditQuery
    where TContext : DbContext, IAuditDbContext
{
    public async Task<PagedResult<AuditEventView>> SearchAsync(
        AuditQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);

        var page = query.Page < 1 ? 1 : query.Page;
        var pageSize = Math.Clamp(query.PageSize, 1, 200);

        IQueryable<AuditEntry> source = dbContext.AuditEntries.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Category))
        {
            source = source.Where(x => x.Category == query.Category);
        }

        if (!string.IsNullOrWhiteSpace(query.Module))
        {
            source = source.Where(x => x.Module == query.Module);
        }

        if (query.ActorUserId is { } actorUserId)
        {
            source = source.Where(x => x.ActorUserId == actorUserId);
        }

        if (!string.IsNullOrWhiteSpace(query.Action))
        {
            source = source.Where(x => x.Action == query.Action);
        }

        if (!string.IsNullOrWhiteSpace(query.Resource))
        {
            source = source.Where(x => x.Resource == query.Resource);
        }

        if (query.From is { } from)
        {
            source = source.Where(x => x.OccurredAt >= from);
        }

        if (query.To is { } to)
        {
            source = source.Where(x => x.OccurredAt <= to);
        }

        var total = await source.LongCountAsync(cancellationToken).ConfigureAwait(false);

        var rows = await source
            .OrderByDescending(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new
            {
                x.Id,
                x.OccurredAt,
                x.Category,
                x.Module,
                x.ActorUserId,
                x.ActorLabel,
                x.Action,
                x.Resource,
                x.ResourceId,
                x.Outcome,
                x.CorrelationId,
                x.IpAddress,
                x.Changes,
            })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var items = rows
            .Select(x => new AuditEventView(
                x.Id,
                x.OccurredAt,
                x.Category,
                x.Module,
                x.ActorUserId,
                x.ActorLabel,
                x.Action,
                x.Resource,
                x.ResourceId,
                x.Outcome,
                x.CorrelationId,
                x.IpAddress,
                x.Changes))
            .ToList();

        return new PagedResult<AuditEventView>(items, page, pageSize, total);
    }
}
