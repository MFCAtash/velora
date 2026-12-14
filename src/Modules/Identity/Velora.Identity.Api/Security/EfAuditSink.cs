using Velora.BuildingBlocks.Application;

namespace Velora.Identity.Api.Security;

/// <summary>
/// Security audit sink writing into the shared append-only <c>infra.audit_events</c> table via
/// <see cref="IAuditRecorder"/> (ADR-019). Never stores secrets/PII bodies; only metadata and
/// correlation. No update/delete API.
/// </summary>
public sealed class EfAuditSink(IAuditRecorder recorder) : IAuditSink
{
    public Task WriteAsync(AuditEvent auditEvent, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(auditEvent);

        return recorder.RecordAsync(
            new AuditRecord(
                AuditCategories.Security,
                Module: "Identity",
                Action: auditEvent.Action,
                Resource: auditEvent.Resource,
                ResourceId: auditEvent.ResourceId,
                Outcome: auditEvent.Outcome,
                ActorUserId: auditEvent.ActorUserId,
                ActorLabel: null,
                CorrelationId: auditEvent.CorrelationId,
                IpAddress: auditEvent.IpAddress),
            cancellationToken);
    }
}
