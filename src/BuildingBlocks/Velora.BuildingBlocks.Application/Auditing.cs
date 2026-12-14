namespace Velora.BuildingBlocks.Application;

/// <summary>Audit categories stored in <c>infra.audit_events.category</c>.</summary>
public static class AuditCategories
{
    /// <summary>Authentication/authorization/account events (login, lockout, role change).</summary>
    public const string Security = "security";

    /// <summary>Automatic before/after records for aggregates marked <c>IAuditable</c>.</summary>
    public const string Change = "change";
}

/// <summary>
/// One audited property change. <paramref name="Masked"/> is true for sensitive properties: the
/// before/after values are withheld, but the fact that the property changed is preserved.
/// </summary>
public sealed record AuditChange(string Property, string? Before, string? After, bool Masked);

/// <summary>
/// An audit event to append. Never carries secrets or PII bodies: only identity, correlation,
/// outcome and (for changes) masked property deltas.
/// </summary>
public sealed record AuditRecord(
    string Category,
    string Module,
    string Action,
    string Resource,
    string? ResourceId,
    string Outcome,
    Guid? ActorUserId,
    string? ActorLabel,
    string? CorrelationId,
    string? IpAddress,
    IReadOnlyList<AuditChange>? Changes = null);

/// <summary>Appends audit events. Production implementation writes the shared <c>infra.audit_events</c>.</summary>
public interface IAuditRecorder
{
    Task RecordAsync(AuditRecord record, CancellationToken cancellationToken = default);
}

/// <summary>Read model of one audit row (no secrets: masked deltas only).</summary>
public sealed record AuditEventView(
    long Id,
    DateTimeOffset OccurredAt,
    string Category,
    string Module,
    Guid? ActorUserId,
    string? ActorLabel,
    string Action,
    string Resource,
    string? ResourceId,
    string Outcome,
    string? CorrelationId,
    string? IpAddress,
    string? Changes);

/// <summary>Filter for the read-only audit query. All fields are optional; paging defaults are clamped.</summary>
public sealed record AuditQuery(
    string? Category = null,
    string? Module = null,
    Guid? ActorUserId = null,
    string? Action = null,
    string? Resource = null,
    DateTimeOffset? From = null,
    DateTimeOffset? To = null,
    int Page = 1,
    int PageSize = 50);

/// <summary>Read-only access to the audit log. The write path is <see cref="IAuditRecorder"/>.</summary>
public interface IAuditQuery
{
    Task<PagedResult<AuditEventView>> SearchAsync(AuditQuery query, CancellationToken cancellationToken = default);
}

/// <summary>Null query (no database configured): reports an empty, honest result set.</summary>
public sealed class NullAuditQuery : IAuditQuery
{
    public Task<PagedResult<AuditEventView>> SearchAsync(AuditQuery query, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        return Task.FromResult(new PagedResult<AuditEventView>([], 1, query.PageSize, 0));
    }
}

/// <summary>
/// Ambient actor/correlation used by the automatic change auditing. Implemented from the HTTP
/// context in the host; a null implementation is used by design-time and non-web hosts.
/// </summary>
public interface IAuditContext
{
    Guid? ActorUserId { get; }

    string? ActorLabel { get; }

    string? CorrelationId { get; }

    string? IpAddress { get; }
}

/// <summary>Non-web/background audit context: no actor, no correlation. Values are recorded as absent.</summary>
public sealed class NullAuditContext : IAuditContext
{
    public Guid? ActorUserId => null;

    public string? ActorLabel => null;

    public string? CorrelationId => null;

    public string? IpAddress => null;
}

/// <summary>Test/development recorder that drops events. Never selected when a database is configured.</summary>
public sealed class NullAuditRecorder : IAuditRecorder
{
    public Task RecordAsync(AuditRecord record, CancellationToken cancellationToken = default) => Task.CompletedTask;
}
