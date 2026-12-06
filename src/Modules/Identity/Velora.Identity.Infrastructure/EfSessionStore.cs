using Microsoft.EntityFrameworkCore;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>Durable <see cref="ISessionStore"/> over EF `identity.sessions`. Tokens stored hashed. Replay-safe refresh.</summary>
public sealed class EfSessionStore(IdentityDbContext db) : ISessionStore
{
    public Task AddAsync(Session session, CancellationToken cancellationToken = default)
    {
        db.Sessions.Add(session);
        return db.SaveChangesAsync(cancellationToken);
    }

    public Task<Session?> GetByIdAsync(Guid sessionId, CancellationToken cancellationToken = default) =>
        db.Sessions.FirstOrDefaultAsync(s => s.Id == sessionId, cancellationToken);

    public Task<Session?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default) =>
        db.Sessions.FirstOrDefaultAsync(s => s.TokenHash == tokenHash, cancellationToken);

    public Task<Session?> GetByRefreshTokenHashAsync(string refreshTokenHash, CancellationToken cancellationToken = default) =>
        db.Sessions.FirstOrDefaultAsync(s => s.RefreshTokenHash == refreshTokenHash, cancellationToken);

    public async Task<IReadOnlyList<Session>> GetActiveForUserAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default) =>
        await db.Sessions.Where(s => s.UserId == userId && s.RevokedAt == null && s.ExpiresAt > now)
            .OrderByDescending(s => s.CreatedAt).ToListAsync(cancellationToken);

    public Task UpdateAsync(Session session, CancellationToken cancellationToken = default) => db.SaveChangesAsync(cancellationToken);

    public async Task RevokeAllForUserAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var sessions = await db.Sessions.Where(s => s.UserId == userId && s.RevokedAt == null).ToListAsync(cancellationToken);
        foreach (var s in sessions)
        {
            s.Revoke(now);
        }

        await db.SaveChangesAsync(cancellationToken);
    }
}

/// <summary>Durable <see cref="IOneTimeTokenStore"/> over EF. Single-use; hashed; TTL.</summary>
public sealed class EfOneTimeTokenStore(IdentityDbContext db) : IOneTimeTokenStore
{
    public Task StoreAsync(string purpose, string tokenHash, Guid userId, DateTimeOffset expiresAt, CancellationToken cancellationToken = default)
    {
        db.OneTimeTokens.Add(new OneTimeTokenEntity { Purpose = purpose, TokenHash = tokenHash, UserId = userId, ExpiresAt = expiresAt });
        return db.SaveChangesAsync(cancellationToken);
    }

    public async Task<Guid?> ConsumeAsync(string purpose, string tokenHash, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var entity = await db.OneTimeTokens.FirstOrDefaultAsync(t => t.Purpose == purpose && t.TokenHash == tokenHash, cancellationToken);
        if (entity is null || entity.UsedAt is not null || entity.ExpiresAt <= now)
        {
            return null;
        }

        entity.UsedAt = now; // single-use
        await db.SaveChangesAsync(cancellationToken);
        return entity.UserId;
    }
}
