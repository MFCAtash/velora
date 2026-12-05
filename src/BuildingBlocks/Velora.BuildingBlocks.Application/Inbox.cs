namespace Velora.BuildingBlocks.Application;

/// <summary>Status of a consumed inbound integration event.</summary>
public enum InboxMessageStatus
{
    Processed,
    Failed
}

/// <summary>Recorded inbound integration event for consumer-side deduplication.</summary>
public sealed record InboxMessage
{
    public Guid MessageId { get; init; }

    public string Consumer { get; init; } = string.Empty;

    public string Type { get; init; } = string.Empty;

    public DateTimeOffset ReceivedAt { get; init; }

    public DateTimeOffset? ProcessedAt { get; init; }

    public InboxMessageStatus Status { get; init; } = InboxMessageStatus.Processed;

    public string? LastError { get; init; }
}

/// <summary>
/// Consumer-side inbox. Guarantees at-least-once delivery becomes effectively-once per consumer
/// by recording processed message ids. Backed by a durable table in production; in-memory for tests.
/// </summary>
public interface IInboxStore
{
    /// <summary>Returns true if this is the first time <paramref name="consumer"/> sees <paramref name="messageId"/>.</summary>
    Task<bool> TryBeginAsync(string consumer, Guid messageId, string type, DateTimeOffset receivedAt, CancellationToken cancellationToken = default);

    Task MarkProcessedAsync(string consumer, Guid messageId, DateTimeOffset processedAt, CancellationToken cancellationToken = default);

    Task MarkFailedAsync(string consumer, Guid messageId, string error, CancellationToken cancellationToken = default);
}
