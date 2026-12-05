using Velora.Identity.Domain;

namespace Velora.Identity.Application;

/// <summary>Argon2id password hashing (§34.4). Never logs plaintext; timing-safe verify.</summary>
public interface IPasswordHasher
{
    string Hash(string password);

    bool Verify(string password, string passwordHash);
}

/// <summary>HIBP k-anonymity breach check (§34.4). No full password leaves; offline → no-op.</summary>
public interface IBreachChecker
{
    Task<bool> IsPwnedAsync(string password, CancellationToken cancellationToken = default);
}

/// <summary>Password policy (length/complexity/blocklist; no PII).</summary>
public interface IPasswordPolicy
{
    IReadOnlyList<string> Validate(string password);
}

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);

    Task AddAsync(User user, CancellationToken cancellationToken = default);

    Task UpdateAsync(User user, CancellationToken cancellationToken = default);
}

public interface ISessionStore
{
    Task AddAsync(Session session, CancellationToken cancellationToken = default);

    Task<Session?> GetByIdAsync(Guid sessionId, CancellationToken cancellationToken = default);

    Task<Session?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default);

    Task<Session?> GetByRefreshTokenHashAsync(string refreshTokenHash, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Session>> GetActiveForUserAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task UpdateAsync(Session session, CancellationToken cancellationToken = default);

    Task RevokeAllForUserAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default);
}

/// <summary>MFA TOTP/Passkey. Secrets encrypted at rest; recovery codes hashed; never logged.</summary>
public interface IMfaService
{
    /// <summary>Generate a TOTP secret + otpauth URL for enrollment.</summary>
    (string Base32Secret, string OtpAuthUrl) CreateTotpSecret(string accountName);

    /// <summary>RFC 6238 TOTP verify (30s window ±1 step).</summary>
    bool VerifyTotp(string base32Secret, string code, DateTimeOffset now);

    /// <summary>Single-use recovery codes; returns hashed codes + plaintext-once codes.</summary>
    (IReadOnlyList<string> PlaintextOnce, IReadOnlyList<string> Hashes) GenerateRecoveryCodes(int count = 10);
}

/// <summary>Protect secrets at rest (MFA/VIN-style Data Protection). Never log output.</summary>
public interface ISecretProtector
{
    string Protect(string plaintext);

    string Unprotect(string protectedValue);
}

/// <summary>
/// RBAC + Policy-Based + **object-level** authorization (§16/§34.4 + `docs/security/permission-matrix.md`).
/// </summary>
public interface IAuthorizationService
{
    bool Can(string role, string resource, string action);

    /// <summary>Object-level: owner OR staff/manager OR explicit grant. Prevents IDOR.</summary>
    bool CanAccess(string role, string resource, string action, Guid? ownerId, Guid? userId);
}

/// <summary>One-time tokens (email verify, password reset). Single-use; short TTL; hashed.</summary>
public interface IOneTimeTokenService
{
    string Create();

    string Hash(string token);
}
