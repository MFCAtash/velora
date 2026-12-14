using Microsoft.AspNetCore.Http;
using Velora.BuildingBlocks.Application;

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

/// <summary>
/// Ambient actor/correlation for the automatic change audit, read from the current request (ADR-019).
/// Deliberately stores no PII: the actor is the user id, never the email; the correlation id is the
/// request's <c>TraceIdentifier</c> (set by the correlation middleware).
/// </summary>
public sealed class HttpAuditContext(IHttpContextAccessor accessor, ICurrentUser currentUser) : IAuditContext
{
    public Guid? ActorUserId => currentUser.UserId;

    public string? ActorLabel => null;

    public string? CorrelationId => accessor.HttpContext?.TraceIdentifier;

    public string? IpAddress => accessor.HttpContext?.Connection.RemoteIpAddress?.ToString();
}
