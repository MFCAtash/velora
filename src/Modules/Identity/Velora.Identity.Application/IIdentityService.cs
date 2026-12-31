using Velora.BuildingBlocks.Domain;
using Velora.Identity.Domain;

namespace Velora.Identity.Application;

public sealed record RegisterUser(string Email, string Password);

public sealed record AuthResult(
    Guid UserId,
    string Email,
    bool MfaRequired,
    string? SessionToken,
    string? RefreshToken,
    DateTimeOffset? ExpiresAt,
    string[] Roles,
    Guid? SessionId = null,
    bool MfaAuthenticated = false,
    DateTimeOffset? RefreshExpiresAt = null);

public sealed record MfaEnrollment(string Base32Secret, string OtpAuthUrl, IReadOnlyList<string> RecoveryCodesOnce);

/// <summary>Account-scoped session metadata for the self-service session list (no token material).</summary>
public sealed record SessionSummary(Guid Id, string? Device, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt);

/// <summary>Single-use one-time tokens (email verification / password reset), stored hashed + TTL.</summary>
public interface IOneTimeTokenStore
{
    Task StoreAsync(string purpose, string tokenHash, Guid userId, DateTimeOffset expiresAt, CancellationToken cancellationToken = default);

    /// <summary>Consume a token (single-use); returns userId if valid + not expired + not used.</summary>
    Task<Guid?> ConsumeAsync(string purpose, string tokenHash, DateTimeOffset now, CancellationToken cancellationToken = default);
}

/// <summary>
/// Phase-2 Identity &amp; Authorization (§34.4). Uniform errors (no enumeration/no-leak); MFA; RBAC + object-level.
/// </summary>
public interface IIdentityService
{
    Task<Result<Guid>> RegisterAsync(RegisterUser command, CancellationToken cancellationToken = default);

    Task<Result<string>> CreateEmailVerificationTokenAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Issues a verification token and queues the email. Returns failure when the token could not
    /// be persisted or queued (the caller may surface "email not queued" honestly).
    /// </summary>
    Task<Result> SendEmailVerificationAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Uniform resend: always succeeds, sends only when the account exists and is unverified.</summary>
    Task<Result> ResendVerificationEmailAsync(string email, CancellationToken cancellationToken = default);

    Task<Result> VerifyEmailAsync(string token, CancellationToken cancellationToken = default);

    Task<Result<AuthResult>> LoginAsync(string email, string password, string? mfaCode, string? device, CancellationToken cancellationToken = default);

    Task<Result> LogoutAsync(Guid sessionId, CancellationToken cancellationToken = default);

    Task<Result> LogoutAllAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<Result<AuthResult>> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default);

    /// <summary>Always succeeds uniformly (no email enumeration); returns reset token for out-of-band delivery.</summary>
    Task<Result<string?>> ForgotPasswordAsync(string email, CancellationToken cancellationToken = default);

    /// <summary>
    /// Uniform password-reset request that queues the email when the account exists. Always
    /// succeeds so unknown addresses cannot be distinguished.
    /// </summary>
    Task<Result> RequestPasswordResetAsync(string email, CancellationToken cancellationToken = default);

    Task<Result> ResetPasswordAsync(string token, string newPassword, CancellationToken cancellationToken = default);

    Task<Result<MfaEnrollment>> EnrollTotpAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<Result> VerifyAndActivateMfaAsync(Guid userId, string code, CancellationToken cancellationToken = default);

    Task<Result> AssignRoleAsync(Guid userId, string role, CancellationToken cancellationToken = default);

    /// <summary>Self-service profile update (display name only; email changes need re-verification).</summary>
    Task<Result> UpdateProfileAsync(Guid userId, string? displayName, CancellationToken cancellationToken = default);

    /// <summary>
    /// Changes the password after verifying the current one, bumps the security stamp and revokes
    /// every session (the caller clears cookies; the user signs in again with the new password).
    /// </summary>
    Task<Result> ChangePasswordAsync(Guid userId, string currentPassword, string newPassword, CancellationToken cancellationToken = default);

    /// <summary>Lists the caller's active server-side sessions.</summary>
    Task<Result<IReadOnlyList<SessionSummary>>> ListSessionsAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Revokes one session owned by the caller (anti-IDOR: unknown/foreign session is 404).</summary>
    Task<Result> RevokeSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
}
