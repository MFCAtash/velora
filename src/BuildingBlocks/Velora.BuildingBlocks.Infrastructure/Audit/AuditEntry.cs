namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Append-only audit record stored in the shared <c>infra.audit_events</c> table (ADR-019).
/// Covers both security events and automatic change records. Never updated or deleted;
/// <see cref="EventHash"/> chains to <see cref="PreviousHash"/> (SHA-256) for tamper evidence.
/// </summary>
public sealed class AuditEntry
{
    public long Id { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    /// <summary>One of <see cref="AuditLogCategories"/>: <c>security</c> or <c>change</c>.</summary>
    public string Category { get; set; } = string.Empty;

    /// <summary>Owning module (Catalog/Commerce/Inventory/Identity).</summary>
    public string Module { get; set; } = string.Empty;

    public Guid? ActorUserId { get; set; }

    public string? ActorLabel { get; set; }

    public string Action { get; set; } = string.Empty;

    public string Resource { get; set; } = string.Empty;

    public string? ResourceId { get; set; }

    public string Outcome { get; set; } = string.Empty;

    public string? CorrelationId { get; set; }

    public string? IpAddress { get; set; }

    /// <summary>JSON array of <c>{ property, before, after, masked }</c> entries; empty for events without deltas.</summary>
    public string? Changes { get; set; }

    public string PreviousHash { get; set; } = string.Empty;

    public string EventHash { get; set; } = string.Empty;
}

/// <summary>Category constants mirrored in the schema; kept here so the infrastructure layer stays self-contained.</summary>
public static class AuditLogCategories
{
    public const string Security = "security";

    public const string Change = "change";
}
