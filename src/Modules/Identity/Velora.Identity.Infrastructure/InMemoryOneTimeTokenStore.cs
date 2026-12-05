using System.Collections.Concurrent;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

public sealed class InMemoryOneTimeTokenStore : IOneTimeTokenStore
{
    private readonly ConcurrentDictionary<(string Purpose, string TokenHash), (Guid UserId, DateTimeOffset ExpiresAt, bool Used)> _tokens = new();

    public Task StoreAsync(string purpose, string tokenHash, Guid userId, DateTimeOffset expiresAt, CancellationToken cancellationToken = default)
    {
        _tokens[(purpose, tokenHash)] = (userId, expiresAt, false);
        return Task.CompletedTask;
    }

    public Task<Guid?> ConsumeAsync(string purpose, string tokenHash, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var key = (purpose, tokenHash);
        if (!_tokens.TryGetValue(key, out var entry)) return Task.FromResult<Guid?>(null);
        if (entry.Used || entry.ExpiresAt <= now) return Task.FromResult<Guid?>(null);

        // single-use
        _tokens.TryUpdate(key, (entry.UserId, entry.ExpiresAt, true), (entry.UserId, entry.ExpiresAt, false));
        return Task.FromResult<Guid?>(entry.UserId);
    }
}
