namespace Velora.Identity.Api.Security;

/// <summary>Security audit event (no secrets/PII; correlation; tamper-evident sink in production). §P4.</summary>
public sealed record AuditEvent(
    DateTimeOffset OccurredAt,
    Guid? ActorUserId,
    string Action,
    string Resource,
    string? ResourceId,
    string Outcome,
    string? CorrelationId,
    string? IpAddress);

/// <summary>Audit sink. Production: append-only table + integrity chain. Never logs secrets/PII bodies.</summary>
public interface IAuditSink
{
    Task WriteAsync(AuditEvent auditEvent, CancellationToken cancellationToken = default);
}

/// <summary>Development/test sink. Production replaces with durable append-only audit log.</summary>
public sealed class NullAuditSink : IAuditSink
{
    public Task WriteAsync(AuditEvent auditEvent, CancellationToken cancellationToken = default) => Task.CompletedTask;
}
