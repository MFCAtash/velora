using Velora.BuildingBlocks.Domain;

namespace Velora.Identity.Domain;

/// <summary>
/// Server-side session. Tokens are stored hashed; HttpOnly+Secure+SameSite cookies + antiforgery at API (ADR-004).
/// Refresh tokens single-use; revocation + list; SecurityStamp invalidation.
/// </summary>
public sealed class Session : AggregateRoot<Guid>
{
    private Session(Guid id, Guid userId, string tokenHash, string refreshTokenHash, string securityStamp,
        DateTimeOffset createdAt, DateTimeOffset expiresAt, DateTimeOffset refreshExpiresAt, string? device) : base(id)
    {
        UserId = userId;
        TokenHash = tokenHash;
        RefreshTokenHash = refreshTokenHash;
        SecurityStamp = securityStamp;
        CreatedAt = createdAt;
        ExpiresAt = expiresAt;
        RefreshExpiresAt = refreshExpiresAt;
        Device = device;
    }

    public Guid UserId { get; }

    public string TokenHash { get; private set; }

    public string RefreshTokenHash { get; private set; }

    public string SecurityStamp { get; }

    public DateTimeOffset CreatedAt { get; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset RefreshExpiresAt { get; private set; }

    public DateTimeOffset? RevokedAt { get; private set; }

    public string? Device { get; }

    public bool IsActive(DateTimeOffset now, string currentSecurityStamp) =>
        RevokedAt is null && ExpiresAt > now && SecurityStamp == currentSecurityStamp;

    public bool CanRefresh(DateTimeOffset now, string currentSecurityStamp) =>
        RevokedAt is null && RefreshExpiresAt > now && SecurityStamp == currentSecurityStamp;

    public static Session Create(Guid id, Guid userId, string tokenHash, string refreshTokenHash, string securityStamp,
        DateTimeOffset now, TimeSpan sessionLifetime, TimeSpan refreshLifetime, string? device)
    {
        Guard.NotNullOrWhiteSpace(tokenHash, nameof(tokenHash));
        Guard.NotNullOrWhiteSpace(refreshTokenHash, nameof(refreshTokenHash));
        return new Session(id, userId, tokenHash, refreshTokenHash, securityStamp, now, now + sessionLifetime, now + refreshLifetime, device);
    }

    /// <summary>
    /// Rotate both the session and refresh token (single-use); revoke on replay detection at
    /// service level. Rotating the session token hash too means an old access/session token can
    /// never be replayed after a refresh.
    /// </summary>
    public void RotateRefresh(string newTokenHash, string newRefreshTokenHash, DateTimeOffset now, TimeSpan sessionLifetime, TimeSpan refreshLifetime)
    {
        Guard.NotNullOrWhiteSpace(newTokenHash, nameof(newTokenHash));
        Guard.NotNullOrWhiteSpace(newRefreshTokenHash, nameof(newRefreshTokenHash));
        TokenHash = newTokenHash;
        RefreshTokenHash = newRefreshTokenHash;
        ExpiresAt = now + sessionLifetime;
        RefreshExpiresAt = now + refreshLifetime;
    }

    public void Revoke(DateTimeOffset now) => RevokedAt = now;
}
