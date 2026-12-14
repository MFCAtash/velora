using System.Collections.Concurrent;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>Thread-safe in-memory <see cref="IInboxStore"/> for tests and single-node use.</summary>
public sealed class InMemoryInboxStore : IInboxStore
{
    private readonly ConcurrentDictionary<(string Consumer, Guid MessageId), InboxMessage> _messages = new();

    public Task<bool> TryBeginAsync(string consumer, Guid messageId, string type, DateTimeOffset receivedAt, CancellationToken cancellationToken = default)
    {
        var key = (consumer, messageId);
        if (_messages.ContainsKey(key))
        {
            return Task.FromResult(false);
        }

        return Task.FromResult(_messages.TryAdd(key, new InboxMessage
        {
            MessageId = messageId,
            Consumer = consumer,
            Type = type,
            ReceivedAt = receivedAt
        }));
    }

    public Task MarkProcessedAsync(string consumer, Guid messageId, DateTimeOffset processedAt, CancellationToken cancellationToken = default)
    {
        _messages.AddOrUpdate(
            (consumer, messageId),
            _ => new InboxMessage { Consumer = consumer, MessageId = messageId, ProcessedAt = processedAt },
            (_, existing) => existing with { ProcessedAt = processedAt, Status = InboxMessageStatus.Processed });
        return Task.CompletedTask;
    }

    public Task MarkFailedAsync(string consumer, Guid messageId, string error, CancellationToken cancellationToken = default)
    {
        _messages.AddOrUpdate(
            (consumer, messageId),
            _ => new InboxMessage { Consumer = consumer, MessageId = messageId, Status = InboxMessageStatus.Failed, LastError = error },
            (_, existing) => existing with { Status = InboxMessageStatus.Failed, LastError = error });
        return Task.CompletedTask;
    }
}

/// <summary>
/// Thread-safe in-memory <see cref="IIdempotencyStore"/> for tests and single-node use.
/// Production uses the durable <c>infra.idempotency_keys</c> table (ADR-022).
/// </summary>
public sealed class InMemoryIdempotencyStore(IClock clock) : IIdempotencyStore
{
    private sealed record Entry(string Hash, DateTimeOffset Expires, bool Completed, int? Status, string? Body, string? ContentType);

    private readonly ConcurrentDictionary<string, Entry> _keys = new();

    public Task<IdempotencyReservation> TryReserveAsync(string key, string requestHash, TimeSpan ttl, CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        while (true)
        {
            var now = clock.UtcNow;
            Prune(now);

            if (_keys.TryGetValue(key, out var existing))
            {
                if (existing.Hash != requestHash)
                {
                    return Task.FromResult(new IdempotencyReservation(IdempotencyOutcome.Conflict));
                }

                return Task.FromResult(existing.Completed
                    ? new IdempotencyReservation(IdempotencyOutcome.Replay, existing.Status, existing.Body, existing.ContentType)
                    : new IdempotencyReservation(IdempotencyOutcome.InProgress));
            }

            // TryAdd loses cleanly to a concurrent reservation; the loop then re-evaluates it.
            if (_keys.TryAdd(key, new Entry(requestHash, now + ttl, Completed: false, Status: null, Body: null, ContentType: null)))
            {
                return Task.FromResult(new IdempotencyReservation(IdempotencyOutcome.Started));
            }
        }
    }

    public Task CompleteAsync(string key, int statusCode, string? body, string? contentType, CancellationToken cancellationToken = default)
    {
        _keys.AddOrUpdate(
            key,
            _ => new Entry(string.Empty, clock.UtcNow, Completed: true, statusCode, body, contentType),
            (_, existing) => existing with { Completed = true, Status = statusCode, Body = body, ContentType = contentType });
        return Task.CompletedTask;
    }

    public Task ReleaseAsync(string key, CancellationToken cancellationToken = default)
    {
        // Only a still-in-flight reservation is released; the value-compare overload cannot remove a
        // reservation another thread completed in the meantime.
        if (_keys.TryGetValue(key, out var entry) && !entry.Completed)
        {
            _keys.TryRemove(new KeyValuePair<string, Entry>(key, entry));
        }

        return Task.CompletedTask;
    }

    private void Prune(DateTimeOffset now)
    {
        foreach (var entry in _keys.Where(kv => kv.Value.Expires <= now).ToArray())
        {
            _keys.TryRemove(entry);
        }
    }
}
