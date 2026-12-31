using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

public sealed record IdentityOptions
{
    public int MaxFailedLogins { get; init; } = 5;

    public TimeSpan LockoutDuration { get; init; } = TimeSpan.FromMinutes(15);

    public TimeSpan SessionLifetime { get; init; } = TimeSpan.FromMinutes(30);

    public TimeSpan RefreshLifetime { get; init; } = TimeSpan.FromDays(14);

    public TimeSpan TokenLifetime { get; init; } = TimeSpan.FromMinutes(30);
}

/// <summary>Production identity service. No PII logging; uniform errors; no-leak.</summary>
public sealed class IdentityService(
    IUserRepository users,
    ISessionStore sessions,
    IOneTimeTokenStore tokens,
    IPasswordHasher passwordHasher,
    IPasswordPolicy passwordPolicy,
    IBreachChecker breachChecker,
    IMfaService mfa,
    ISecretProtector secretProtector,
    IOneTimeTokenService oneTimeToken,
    Velora.BuildingBlocks.Domain.IClock clock,
    Velora.BuildingBlocks.Domain.IIdGenerator idGenerator,
    IAuditRecorder auditRecorder,
    IAuditContext auditContext,
    IIdentityEmailNotifier emailNotifier,
    IdentityOptions options) : IIdentityService
{
    private const string InvalidCredentials = "invalidCredentials";
    private const string EmailPurpose = "email-verification";
    private const string ResetPurpose = "password-reset";

    public async Task<Result<Guid>> RegisterAsync(RegisterUser command, CancellationToken cancellationToken = default)
    {
        // validate email + password policy + HIBP + uniqueness; no PII log
        Email email;
        try { email = Email.Create(command.Email); }
        catch (DomainException) { return Result.Failure<Guid>(Error.Validation("email.invalid", "Invalid email.")); }

        var policyErrors = passwordPolicy.Validate(command.Password);
        if (policyErrors.Count > 0) return Result.Failure<Guid>(Error.Validation("password.weak", "Password does not meet policy."));

        if (await breachChecker.IsPwnedAsync(command.Password, cancellationToken).ConfigureAwait(false))
            return Result.Failure<Guid>(Error.Validation("password.breached", "Password has appeared in a breach."));

        if (await users.GetByEmailAsync(email.Value, cancellationToken).ConfigureAwait(false) is not null)
            return Result.Failure<Guid>(Error.Conflict("email.taken", "Unable to register.")); // generic; no enumeration in API

        var hash = passwordHasher.Hash(command.Password);
        var user = User.Register(idGenerator.NewId(), email, hash, clock.UtcNow);
        user.AssignRole(Roles.Customer, clock.UtcNow);
        try
        {
            await users.AddAsync(user, cancellationToken).ConfigureAwait(false);
        }
        catch (DbUpdateException)
        {
            // Lost a concurrent-registration race on ux_users_email: return the same generic
            // conflict as the pre-check instead of leaking a 500.
            return Result.Failure<Guid>(Error.Conflict("email.taken", "Unable to register."));
        }

        return Result.Success<Guid>(user.Id);
    }

    public async Task<Result<string>> CreateEmailVerificationTokenAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure<string>(Error.NotFound("user.notFound", "User not found."));
        var token = oneTimeToken.Create();
        await tokens.StoreAsync(EmailPurpose, oneTimeToken.Hash(token), userId, clock.UtcNow + options.TokenLifetime, cancellationToken).ConfigureAwait(false);
        return Result.Success<string>(token); // delivered out-of-band; never logged
    }

    public async Task<Result> SendEmailVerificationAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure(Error.NotFound("user.notFound", "User not found."));
        if (user.EmailVerified || user.Status == UserStatus.Deleted) return Result.Success();

        var token = await CreateEmailVerificationTokenAsync(userId, cancellationToken).ConfigureAwait(false);
        if (token.IsFailure) return Result.Failure(token.Error);

        return await emailNotifier
            .SendEmailVerificationAsync(user.Email.Value, token.Value, cancellationToken)
            .ConfigureAwait(false);
    }

    public async Task<Result> ResendVerificationEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        // Uniform: an unknown or already-verified address is indistinguishable from a queued resend.
        var user = await users.GetByEmailAsync(email ?? string.Empty, cancellationToken).ConfigureAwait(false);
        if (user is null || user.EmailVerified || user.Status == UserStatus.Deleted) return Result.Success();

        await SendEmailVerificationAsync(user.Id, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result> VerifyEmailAsync(string token, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(token)) return Result.Failure(Error.Validation("token.required", "Token required."));
        var userId = await tokens.ConsumeAsync(EmailPurpose, oneTimeToken.Hash(token), clock.UtcNow, cancellationToken).ConfigureAwait(false);
        if (userId is null) return Result.Failure(Error.Validation("token.invalid", "Invalid or expired token."));

        var user = await users.GetByIdAsync(userId.Value, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure(Error.NotFound("user.notFound", "User not found."));
        var result = user.VerifyEmail(clock.UtcNow);
        if (result.IsSuccess)
        {
            await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        }

        return result;
    }

    public async Task<Result<AuthResult>> LoginAsync(string email, string password, string? mfaCode, string? device, CancellationToken cancellationToken = default)
    {
        var uniform = Result.Failure<AuthResult>(Error.Unauthorized(InvalidCredentials, "Invalid email or password."));
        var user = await users.GetByEmailAsync(email ?? string.Empty, cancellationToken).ConfigureAwait(false);
        if (user is null || user.PasswordHash is null) return uniform; // no enumeration

        // timing-safe verify against stored hash; run regardless of status to avoid oracle
        var passwordOk = passwordHasher.Verify(password ?? string.Empty, user.PasswordHash);
        if (!passwordOk)
        {
            var wasLocked = user.IsLockedOut(clock.UtcNow);
            user.RecordFailedLogin(options.MaxFailedLogins, options.LockoutDuration, clock.UtcNow);
            await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);

            // Lockout is a security event in its own right. Never expose it to the caller (uniform
            // failure above), but record it internally with correlation/IP and the affected user id.
            if (!wasLocked && user.IsLockedOut(clock.UtcNow))
            {
                await RecordLockoutAuditAsync(user.Id, cancellationToken).ConfigureAwait(false);
            }

            return uniform;
        }

        if (!user.CanAuthenticate(clock.UtcNow)) return uniform; // locked/disabled/unverified

        // MFA mandatory for staff + optional for users if enrolled
        var mfaRequired = user.MfaEnabled || user.IsStaff;
        var mfaAuthenticated = false;
        if (mfaRequired)
        {
            if (string.IsNullOrWhiteSpace(mfaCode)) return Result.Success<AuthResult>(new AuthResult(user.Id, user.Email.Value, true, null, null, null, user.Roles.ToArray()));
            var okMfa = VerifyMfaCode(user, mfaCode, clock.UtcNow);
            if (!okMfa)
            {
                // Wrong TOTP/recovery codes count toward lockout exactly like wrong passwords.
                var wasLocked = user.IsLockedOut(clock.UtcNow);
                user.RecordFailedLogin(options.MaxFailedLogins, options.LockoutDuration, clock.UtcNow);
                await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
                if (!wasLocked && user.IsLockedOut(clock.UtcNow))
                {
                    await RecordLockoutAuditAsync(user.Id, cancellationToken).ConfigureAwait(false);
                }

                return uniform;
            }

            mfaAuthenticated = true;
        }

        user.RecordSuccessfulLogin(clock.UtcNow);
        var sessionToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var refreshToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var session = Session.Create(
            idGenerator.NewId(), user.Id,
            oneTimeToken.Hash(sessionToken), oneTimeToken.Hash(refreshToken),
            user.SecurityStamp ?? string.Empty, clock.UtcNow,
            options.SessionLifetime, options.RefreshLifetime, device);

        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        await sessions.AddAsync(session, cancellationToken).ConfigureAwait(false);

        return Result.Success<AuthResult>(new AuthResult(
            user.Id, user.Email.Value, false, sessionToken, refreshToken, session.ExpiresAt, user.Roles.ToArray(), session.Id, mfaAuthenticated, session.RefreshExpiresAt));
    }

    public async Task<Result> LogoutAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        var session = await sessions.GetByIdAsync(sessionId, cancellationToken).ConfigureAwait(false);
        if (session is null) return Result.Success(); // idempotent
        session.Revoke(clock.UtcNow);
        await sessions.UpdateAsync(session, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result> LogoutAllAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        await sessions.RevokeAllForUserAsync(userId, clock.UtcNow, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result<AuthResult>> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default)
    {
        var uniform = Result.Failure<AuthResult>(Error.Unauthorized(InvalidCredentials, "Invalid refresh token."));
        if (string.IsNullOrWhiteSpace(refreshToken)) return uniform;

        var session = await sessions.GetByRefreshTokenHashAsync(oneTimeToken.Hash(refreshToken), cancellationToken).ConfigureAwait(false);
        if (session is null) return uniform;

        var user = await users.GetByIdAsync(session.UserId, cancellationToken).ConfigureAwait(false);
        if (user is null) return uniform;

        // replay detection: refresh token already rotated (not matching current stored) OR stamp mismatch → revoke all
        if (!session.CanRefresh(clock.UtcNow, user.SecurityStamp ?? string.Empty) || !user.CanAuthenticate(clock.UtcNow))
        {
            await sessions.RevokeAllForUserAsync(user.Id, clock.UtcNow, cancellationToken).ConfigureAwait(false);
            return uniform;
        }

        var newSessionToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        var newRefreshToken = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
        session.RotateRefresh(
            oneTimeToken.Hash(newSessionToken),
            oneTimeToken.Hash(newRefreshToken),
            clock.UtcNow,
            options.SessionLifetime,
            options.RefreshLifetime);
        try
        {
            await sessions.UpdateAsync(session, cancellationToken).ConfigureAwait(false);
        }
        catch (DbUpdateConcurrencyException)
        {
            // A concurrent refresh rotated the same single-use token first; treat this caller as
            // a replay and revoke every session for the user.
            await sessions.RevokeAllForUserAsync(user.Id, clock.UtcNow, cancellationToken).ConfigureAwait(false);
            return uniform;
        }

        return Result.Success<AuthResult>(new AuthResult(
            user.Id,
            user.Email.Value,
            false,
            newSessionToken,
            newRefreshToken,
            session.ExpiresAt,
            user.Roles.ToArray(),
            session.Id,
            user.MfaEnabled,
            session.RefreshExpiresAt));
    }

    public async Task<Result<string?>> ForgotPasswordAsync(string email, CancellationToken cancellationToken = default)
    {
        // uniform: always success; token returned for out-of-band email (never reveal existence)
        var user = await users.GetByEmailAsync(email ?? string.Empty, cancellationToken).ConfigureAwait(false);
        string? token = null;
        if (user is not null)
        {
            token = oneTimeToken.Create();
            await tokens.StoreAsync(ResetPurpose, oneTimeToken.Hash(token), user.Id, clock.UtcNow + options.TokenLifetime, cancellationToken).ConfigureAwait(false);
        }

        return Result.Success<string?>(token);
    }

    public async Task<Result> RequestPasswordResetAsync(string email, CancellationToken cancellationToken = default)
    {
        // Uniform: only an existing, non-deleted account gets an email; the caller sees success either way.
        var user = await users.GetByEmailAsync(email ?? string.Empty, cancellationToken).ConfigureAwait(false);
        if (user is null || user.Status == UserStatus.Deleted) return Result.Success();

        var token = oneTimeToken.Create();
        await tokens.StoreAsync(ResetPurpose, oneTimeToken.Hash(token), user.Id, clock.UtcNow + options.TokenLifetime, cancellationToken).ConfigureAwait(false);
        await emailNotifier.SendPasswordResetAsync(user.Email.Value, token, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result> ResetPasswordAsync(string token, string newPassword, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(token)) return Result.Failure(Error.Validation("token.required", "Token required."));
        if (passwordPolicy.Validate(newPassword).Count > 0) return Result.Failure(Error.Validation("password.weak", "Password does not meet policy."));
        if (await breachChecker.IsPwnedAsync(newPassword, cancellationToken).ConfigureAwait(false)) return Result.Failure(Error.Validation("password.breached", "Password has appeared in a breach."));

        var userId = await tokens.ConsumeAsync(ResetPurpose, oneTimeToken.Hash(token), clock.UtcNow, cancellationToken).ConfigureAwait(false);
        if (userId is null) return Result.Failure(Error.Validation("token.invalid", "Invalid or expired token."));

        var user = await users.GetByIdAsync(userId.Value, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure(Error.NotFound("user.notFound", "User not found."));

        user.ChangePassword(passwordHasher.Hash(newPassword), clock.UtcNow); // bumps SecurityStamp
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        await sessions.RevokeAllForUserAsync(user.Id, clock.UtcNow, cancellationToken).ConfigureAwait(false); // invalidate sessions
        return Result.Success();
    }

    public async Task<Result<MfaEnrollment>> EnrollTotpAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure<MfaEnrollment>(Error.NotFound("user.notFound", "User not found."));

        var (base32, otpauth) = mfa.CreateTotpSecret(user.Email.Value);
        var recovery = mfa.GenerateRecoveryCodes(10);
        var protectedSecret = secretProtector.Protect(base32);

        // Persist a *pending* factor (secret protected at rest + hashed recovery codes). It only
        // starts protecting the account after the user proves possession via /mfa/totp/verify.
        var enrolled = user.EnrollMfa(new MfaFactor(MfaFactorType.Totp, user.Email.Value, protectedSecret, recovery.Hashes), clock.UtcNow);
        if (enrolled.IsFailure) return Result.Failure<MfaEnrollment>(enrolled.Error);
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);

        return Result.Success<MfaEnrollment>(new MfaEnrollment(base32, otpauth, recovery.PlaintextOnce));
    }

    public async Task<Result> VerifyAndActivateMfaAsync(Guid userId, string code, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure(Error.NotFound("user.notFound", "User not found."));
        var factor = user.MfaFactors.FirstOrDefault(f => f.Type == MfaFactorType.Totp);
        if (factor is null) return Result.Failure(Error.Validation("mfa.notEnrolled", "MFA not enrolled."));
        var secret = secretProtector.Unprotect(factor.ProtectedSecret);
        if (!mfa.VerifyTotp(secret, code, clock.UtcNow))
        {
            return Result.Failure(Error.Unauthorized(InvalidCredentials, "Invalid MFA code."));
        }

        var activated = user.ActivateMfa(MfaFactorType.Totp, clock.UtcNow);
        if (activated.IsFailure) return activated;
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result> AssignRoleAsync(Guid userId, string role, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure(Error.NotFound("user.notFound", "User not found."));
        var result = user.AssignRole(role, clock.UtcNow);
        if (result.IsFailure) return result;
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        return result;
    }

    public async Task<Result> UpdateProfileAsync(Guid userId, string? displayName, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure(Error.NotFound("user.notFound", "User not found."));
        var result = user.SetDisplayName(displayName, clock.UtcNow);
        if (result.IsFailure) return result;
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result> ChangePasswordAsync(Guid userId, string currentPassword, string newPassword, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null || user.PasswordHash is null)
            return Result.Failure(Error.Unauthorized(InvalidCredentials, "Invalid current password."));
        if (!passwordHasher.Verify(currentPassword ?? string.Empty, user.PasswordHash))
            return Result.Failure(Error.Validation("password.current_invalid", "Current password is incorrect."));

        var policyErrors = passwordPolicy.Validate(newPassword ?? string.Empty);
        if (policyErrors.Count > 0)
            return Result.Failure(Error.Validation("password.weak", "Password does not meet policy."));
        if (await breachChecker.IsPwnedAsync(newPassword ?? string.Empty, cancellationToken).ConfigureAwait(false))
            return Result.Failure(Error.Validation("password.breached", "Password has appeared in a breach."));

        var changed = user.ChangePassword(passwordHasher.Hash(newPassword!), clock.UtcNow);
        if (changed.IsFailure) return changed;
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        // The security stamp changed anyway; explicitly revoke so no refresh token survives.
        await sessions.RevokeAllForUserAsync(user.Id, clock.UtcNow, cancellationToken).ConfigureAwait(false);
        return Result.Success();
    }

    public async Task<Result<IReadOnlyList<SessionSummary>>> ListSessionsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return Result.Failure<IReadOnlyList<SessionSummary>>(Error.NotFound("user.notFound", "User not found."));

        var now = clock.UtcNow;
        var stamp = user.SecurityStamp ?? string.Empty;
        var active = await sessions.GetActiveForUserAsync(userId, now, cancellationToken).ConfigureAwait(false);
        IReadOnlyList<SessionSummary> list = active
            .Where(session => session.IsActive(now, stamp))
            .OrderByDescending(session => session.CreatedAt)
            .Select(session => new SessionSummary(session.Id, session.Device, session.CreatedAt, session.ExpiresAt))
            .ToList();
        return Result.Success(list);
    }

    public async Task<Result> RevokeSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default)
    {
        var session = await sessions.GetByIdAsync(sessionId, cancellationToken).ConfigureAwait(false);
        // Anti-IDOR: a foreign session id is indistinguishable from a non-existent one.
        if (session is null || session.UserId != userId)
            return Result.Failure(Error.NotFound("session.notFound", "Session not found."));
        if (session.RevokedAt is null)
        {
            session.Revoke(clock.UtcNow);
            await sessions.UpdateAsync(session, cancellationToken).ConfigureAwait(false);
        }

        return Result.Success();
    }

    private bool VerifyMfaCode(User user, string code, DateTimeOffset now)
    {
        // Only an activated factor protects the account; a pending enrollment cannot be used to
        // satisfy MFA (it must be verified through VerifyAndActivateMfaAsync first).
        var factor = user.MfaFactors.FirstOrDefault(f => f.Type == MfaFactorType.Totp && f.ActivatedAt is not null);
        if (factor is not null && mfa.VerifyTotp(secretProtector.Unprotect(factor.ProtectedSecret), code, now)) return true;

        // Recovery code: single-use. A successful match removes the hash from the factor so it
        // can never be replayed; the caller persists the updated user.
        var hash = Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(code.Trim())));
        return user.ConsumeRecoveryCode(hash, now);
    }

    private Task RecordLockoutAuditAsync(Guid userId, CancellationToken cancellationToken) =>
        auditRecorder.RecordAsync(
            new AuditRecord(
                AuditCategories.Security,
                "Identity",
                "auth.lockout",
                "User",
                userId.ToString(),
                "locked",
                userId,
                null,
                auditContext.CorrelationId,
                auditContext.IpAddress),
            cancellationToken);
}
