namespace Velora.BuildingBlocks.Application;

/// <summary>A batch of unprocessed outbox rows claimed for delivery.</summary>
public interface IOutboxRelaySource
{
    /// <summary>
    /// Atomically claims up to <paramref name="batchSize"/> due messages for the current worker and
    /// returns them. Production implementations use <c>FOR UPDATE SKIP LOCKED</c> plus a lease so
    /// multiple relay instances never dispatch the same row concurrently.
    /// </summary>
    Task<IReadOnlyList<OutboxRelayItem>> ClaimBatchAsync(int batchSize, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task MarkProcessedAsync(Guid id, DateTimeOffset processedAt, CancellationToken cancellationToken = default);

    Task MarkFailedAsync(Guid id, string error, int attempts, DateTimeOffset nextAttemptAt, bool deadLetter, CancellationToken cancellationToken = default);
}

/// <summary>Outbox row as seen by the relay (kept provider-agnostic; no EF dependency in Application).</summary>
public sealed record OutboxRelayItem(
    Guid Id,
    string Module,
    string Type,
    string Payload,
    DateTimeOffset OccurredAt,
    int Attempts,
    Guid? CorrelationId,
    Guid? CausationId);

/// <summary>Handles one outbox message type. Registered per type.</summary>
public interface IOutboxHandler
{
    string MessageType { get; }

    Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default);
}

/// <summary>Routes a message to the handler registered for its type.</summary>
public interface IOutboxDispatcher
{
    Task DispatchAsync(OutboxRelayItem message, CancellationToken cancellationToken = default);
}

public sealed record OutboxProcessorOptions
{
    /// <summary>Rows claimed per relay pass.</summary>
    public int BatchSize { get; init; } = 50;

    /// <summary>Attempts before a message is dead-lettered.</summary>
    public int MaxAttempts { get; init; } = 10;

    public TimeSpan BaseRetryDelay { get; init; } = TimeSpan.FromSeconds(5);

    public TimeSpan MaxRetryDelay { get; init; } = TimeSpan.FromMinutes(15);

    /// <summary>
    /// How long a claim is held before another worker may retry it. Must exceed the slowest
    /// expected handler or a duplicate dispatch can happen (consumers deduplicate via the inbox).
    /// </summary>
    public TimeSpan LeaseDuration { get; init; } = TimeSpan.FromMinutes(2);

    /// <summary>Delay between relay passes when the previous pass drained the queue.</summary>
    public TimeSpan PollInterval { get; init; } = TimeSpan.FromSeconds(5);
}

/// <summary>Result of one relay pass.</summary>
public sealed record OutboxProcessResult(int Claimed, int Processed, int Failed, int DeadLettered);
