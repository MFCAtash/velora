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

/// <summary>Thread-safe in-memory <see cref="IIdempotencyStore"/>. Production uses a durable table.</summary>
public sealed class InMemoryIdempotencyStore(IClock clock) : IIdempotencyStore
{
    private readonly ConcurrentDictionary<string, (string Hash, DateTimeOffset Expires)> _keys = new();

    public Task<bool> TryReserveAsync(string key, string requestHash, TimeSpan ttl, CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        var now = clock.UtcNow;
        Prune(now);

        var added = _keys.TryAdd(key, (requestHash, now + ttl));
        return Task.FromResult(added);
    }

    private void Prune(DateTimeOffset now)
    {
        foreach (var entry in _keys.Where(kv => kv.Value.Expires <= now).ToArray())
        {
            _keys.TryRemove(entry.Key, out _);
        }
    }
}
