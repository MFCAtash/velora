namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Centralized transactional outbox row (ADR-017). Lives in the shared <c>infra</c> schema so every
/// module can enlist its integration events in the same database transaction it writes business data in.
/// </summary>
/// <remarks>
/// State machine:
/// <c>pending → claimed (lease) → processed</c> or <c>pending → failed (backoff) → … → dead-lettered</c>.
/// A crashed worker's lease expires and the row becomes claimable again (at-least-once delivery;
/// consumers deduplicate through the inbox).
/// </remarks>
public sealed class OutboxMessage
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public string Module { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public string Payload { get; set; } = "{}";

    public DateTimeOffset OccurredAt { get; set; }

    public DateTimeOffset? ProcessedAt { get; set; }

    /// <summary>Set when the relay gave up after <c>MaxAttempts</c>; kept for inspection/replay.</summary>
    public DateTimeOffset? DeadLetteredAt { get; set; }

    public int Attempts { get; set; }

    public DateTimeOffset? NextAttemptAt { get; set; }

    /// <summary>Lease expiry for the worker that claimed this row. Null = claimable.</summary>
    public DateTimeOffset? LockedUntil { get; set; }

    /// <summary>Opaque worker identity (host + process id) that holds the lease; no PII.</summary>
    public string? LockedBy { get; set; }

    public string? LastError { get; set; }

    public Guid? CorrelationId { get; set; }

    public Guid? CausationId { get; set; }
}
