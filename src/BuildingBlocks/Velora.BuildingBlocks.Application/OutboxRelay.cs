namespace Velora.BuildingBlocks.Application;

/// <summary>A batch of unprocessed outbox rows claimed for delivery.</summary>
public interface IOutboxRelaySource
{
    /// <summary>Atomically claim a batch (production: SELECT ... FOR UPDATE SKIP LOCKED).</summary>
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
    public int BatchSize { get; init; } = 50;

    public int MaxAttempts { get; init; } = 10;

    public TimeSpan BaseRetryDelay { get; init; } = TimeSpan.FromSeconds(5);

    public TimeSpan MaxRetryDelay { get; init; } = TimeSpan.FromMinutes(15);
}

/// <summary>Result of one relay pass.</summary>
public sealed record OutboxProcessResult(int Claimed, int Processed, int Failed, int DeadLettered);
