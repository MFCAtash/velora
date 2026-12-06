using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Velora.Identity.Infrastructure;

namespace Velora.Identity.Api.Security;

/// <summary>
/// EF append-only + hash-chain audit sink (P4-5). Writes `identity.audit_events`.
/// Never stores secrets/PII bodies; only metadata + correlation. No update/delete API.
/// </summary>
public sealed class EfAuditSink(IdentityDbContext db) : IAuditSink
{
    public async Task WriteAsync(AuditEvent auditEvent, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(auditEvent);

        var previousHash = await LatestHashAsync(cancellationToken);
        var canonical = string.Join('|',
            auditEvent.OccurredAt.UtcDateTime.ToString("O"),
            auditEvent.ActorUserId?.ToString() ?? string.Empty,
            auditEvent.Action,
            auditEvent.Resource,
            auditEvent.ResourceId ?? string.Empty,
            auditEvent.Outcome,
            auditEvent.CorrelationId ?? string.Empty,
            auditEvent.IpAddress ?? string.Empty,
            previousHash);

        var eventHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)));

        db.AuditEvents.Add(new AuditEventEntity
        {
            OccurredAt = auditEvent.OccurredAt,
            ActorUserId = auditEvent.ActorUserId,
            Action = auditEvent.Action,
            Resource = auditEvent.Resource,
            ResourceId = auditEvent.ResourceId,
            Outcome = auditEvent.Outcome,
            CorrelationId = auditEvent.CorrelationId,
            IpAddress = auditEvent.IpAddress,
            PreviousHash = previousHash,
            EventHash = eventHash,
        });

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<string> LatestHashAsync(CancellationToken cancellationToken)
    {
        var latest = await db.AuditEvents
            .OrderByDescending(a => a.Id)
            .Select(a => a.EventHash)
            .FirstOrDefaultAsync(cancellationToken);
        return latest ?? string.Empty;
    }
}
