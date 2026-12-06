namespace Velora.Identity.Infrastructure;

/// <summary>
/// Append-only audit record (P4-5). No secrets/PII bodies. `EventHash` chains to `PreviousHash`
/// (SHA-256) for tamper-evidence. Never updated or deleted; retention via separate archival.
/// </summary>
public sealed class AuditEventEntity
{
    public long Id { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    public Guid? ActorUserId { get; set; }

    public string Action { get; set; } = string.Empty;

    public string Resource { get; set; } = string.Empty;

    public string? ResourceId { get; set; }

    public string Outcome { get; set; } = string.Empty;

    public string? CorrelationId { get; set; }

    public string? IpAddress { get; set; }

    public string PreviousHash { get; set; } = string.Empty;

    public string EventHash { get; set; } = string.Empty;
}
