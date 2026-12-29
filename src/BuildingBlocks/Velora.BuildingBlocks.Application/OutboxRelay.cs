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

/// <summary>Aggregate outbox counts for operations and readiness (no payloads, safe to log).</summary>
public sealed record OutboxStats(
    long Pending,
    long Retrying,
    long DeadLettered,
    long Processed,
    DateTimeOffset? OldestPendingAt);

/// <summary>Operator view of one outbox row. Payloads are only exposed to authorized staff endpoints.</summary>
public sealed record OutboxMessageView(
    Guid Id,
    string Module,
    string Type,
    string Payload,
    DateTimeOffset OccurredAt,
    int Attempts,
    DateTimeOffset? NextAttemptAt,
    DateTimeOffset? DeadLetteredAt,
    DateTimeOffset? ProcessedAt,
    string? LastError,
    Guid? CorrelationId,
    Guid? CausationId);

/// <summary>Result of a retention purge pass (bounded by batch size).</summary>
public sealed record OutboxPurgeResult(int ProcessedDeleted, int DeadLetterDeleted);

/// <summary>
/// Staff-only outbox operations (F5B): inspect dead letters, replay them with a fresh retry
/// budget, and purge old terminal rows according to retention policy.
/// </summary>
public interface IOutboxAdminStore
{
    Task<OutboxStats> GetStatsAsync(CancellationToken cancellationToken = default);

    Task<IReadOnlyList<OutboxMessageView>> ListDeadLettersAsync(int take = 50, CancellationToken cancellationToken = default);

    /// <summary>Pending rows with a future <c>NextAttemptAt</c> (delayed/scheduled delivery), soonest first.</summary>
    Task<IReadOnlyList<OutboxMessageView>> ListDeferredAsync(int take = 50, CancellationToken cancellationToken = default);

    Task<OutboxMessageView?> GetAsync(Guid id, CancellationToken cancellationToken = default);

    /// <summary>Returns a dead-lettered row to the pending queue with attempts reset; false when not found/not dead-lettered.</summary>
    Task<bool> ReplayAsync(Guid id, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<OutboxPurgeResult> PurgeAsync(
        DateTimeOffset processedBefore,
        DateTimeOffset deadLetteredBefore,
        int batchSize,
        CancellationToken cancellationToken = default);
}

/// <summary>Retention policy for terminal outbox rows (processed and dead-lettered).</summary>
public sealed record OutboxRetentionOptions
{
    public bool Enabled { get; init; } = true;

    /// <summary>Processed rows older than this many days are purged.</summary>
    public int ProcessedRetentionDays { get; init; } = 30;

    /// <summary>Dead-lettered rows older than this many days are purged (after operator review).</summary>
    public int DeadLetterRetentionDays { get; init; } = 90;

    /// <summary>Maximum rows deleted per category per pass.</summary>
    public int BatchSize { get; init; } = 500;

    /// <summary>How often the retention background service runs.</summary>
    public TimeSpan Interval { get; init; } = TimeSpan.FromHours(1);
}

/// <summary>
/// Test/development-only failure hook for the outbox relay (F5B). Never enabled in production:
/// <c>StartupConfigurationGuard</c> refuses a non-development host with injection enabled.
/// </summary>
public interface IOutboxFailureInjector
{
    bool ShouldFail(OutboxRelayItem message);
}

/// <summary>Default no-op failure injector.</summary>
public sealed class NullOutboxFailureInjector : IOutboxFailureInjector
{
    public bool ShouldFail(OutboxRelayItem message) => false;
}
