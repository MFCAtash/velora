using System.Collections.Concurrent;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>In-memory <see cref="IUserRepository"/> (tests/local). Production uses EF Core `identity` schema.</summary>
public sealed class InMemoryUserRepository : IUserRepository
{
    private readonly ConcurrentDictionary<Guid, User> _byId = new();
    private readonly ConcurrentDictionary<string, Guid> _byEmail = new(StringComparer.OrdinalIgnoreCase);

    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => Task.FromResult(_byId.TryGetValue(id, out var u) ? u : null);

    public Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
        => Task.FromResult(_byEmail.TryGetValue(email.Trim().ToLowerInvariant(), out var id) && _byId.TryGetValue(id, out var u) ? u : null);

    public Task AddAsync(User user, CancellationToken cancellationToken = default)
    {
        _byId[user.Id] = user;
        _byEmail[user.Email.Value.Trim().ToLowerInvariant()] = user.Id;
        return Task.CompletedTask;
    }

    public Task UpdateAsync(User user, CancellationToken cancellationToken = default)
    {
        _byId[user.Id] = user;
        return Task.CompletedTask;
    }
}

/// <summary>In-memory <see cref="ISessionStore"/>.</summary>
public sealed class InMemorySessionStore : ISessionStore
{
    private readonly ConcurrentDictionary<Guid, Session> _byId = new();
    private readonly ConcurrentDictionary<string, Guid> _byToken = new();
    private readonly ConcurrentDictionary<string, Guid> _byRefresh = new();

    public Task AddAsync(Session session, CancellationToken cancellationToken = default)
    {
        _byId[session.Id] = session;
        _byToken[session.TokenHash] = session.Id;
        _byRefresh[session.RefreshTokenHash] = session.Id;
        return Task.CompletedTask;
    }

    public Task<Session?> GetByIdAsync(Guid sessionId, CancellationToken cancellationToken = default)
        => Task.FromResult(_byId.TryGetValue(sessionId, out var s) ? s : null);

    public Task<Session?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
        => Task.FromResult(_byToken.TryGetValue(tokenHash, out var id) && _byId.TryGetValue(id, out var s) ? s : null);

    public Task<Session?> GetByRefreshTokenHashAsync(string refreshTokenHash, CancellationToken cancellationToken = default)
        => Task.FromResult(_byRefresh.TryGetValue(refreshTokenHash, out var id) && _byId.TryGetValue(id, out var s) ? s : null);

    public Task<IReadOnlyList<Session>> GetActiveForUserAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        // caller checks SecurityStamp; here active = not revoked + not expired
        IReadOnlyList<Session> result = _byId.Values
            .Where(s => s.UserId == userId && s.RevokedAt is null && s.ExpiresAt > now)
            .OrderByDescending(s => s.CreatedAt)
            .ToList();
        return Task.FromResult(result);
    }

    public Task UpdateAsync(Session session, CancellationToken cancellationToken = default)
    {
        _byId[session.Id] = session;
        // Rotation changes both hashes; drop stale token indices so old tokens no longer resolve.
        foreach (var pair in _byToken.Where(pair => pair.Value == session.Id).ToArray())
        {
            _byToken.TryRemove(pair.Key, out _);
        }

        foreach (var pair in _byRefresh.Where(pair => pair.Value == session.Id).ToArray())
        {
            _byRefresh.TryRemove(pair.Key, out _);
        }

        _byToken[session.TokenHash] = session.Id;
        _byRefresh[session.RefreshTokenHash] = session.Id;
        return Task.CompletedTask;
    }

    public Task RevokeAllForUserAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        foreach (var s in _byId.Values.Where(s => s.UserId == userId && s.RevokedAt is null).ToList())
        {
            s.Revoke(now);
        }

        return Task.CompletedTask;
    }
}
