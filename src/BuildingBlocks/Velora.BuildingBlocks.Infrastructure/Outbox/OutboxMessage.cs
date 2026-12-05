namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Centralized transactional outbox row. Lives in the shared <c>infra</c> schema.
/// </summary>
public sealed class OutboxMessage
{
    public Guid Id { get; set; } = Guid.CreateVersion7();

    public string Module { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public string Payload { get; set; } = "{}";

    public DateTimeOffset OccurredAt { get; set; }

    public DateTimeOffset? ProcessedAt { get; set; }

    public int Attempts { get; set; }

    public DateTimeOffset? NextAttemptAt { get; set; }

    public string? LastError { get; set; }

    public Guid? CorrelationId { get; set; }

    public Guid? CausationId { get; set; }
}
