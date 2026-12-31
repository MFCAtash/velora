using Velora.BuildingBlocks.Domain;

namespace Velora.Identity.Domain;

/// <summary>
/// Identity aggregate. Password hashing is done outside (IPasswordHasher); domain never sees plaintext.
/// PII is minimized + no PII logging + retention + data-export/delete. State changes only via behavioral methods.
/// </summary>
public sealed class User : AggregateRoot<Guid>
{
    private readonly List<string> _roles = [];
    private readonly List<Consent> _consents = [];
    private readonly List<MfaFactor> _mfaFactors = [];

    private User(Guid id, Email email, string? passwordHash, DateTimeOffset createdAt) : base(id)
    {
        Email = email;
        PasswordHash = passwordHash;
        Status = UserStatus.PendingVerification;
        ProfileLevel = ProfileLevel.L0;
        CreatedAt = createdAt;
        UpdatedAt = createdAt;
    }

    public Email Email { get; private set; }

    public string? PasswordHash { get; private set; }

    public UserStatus Status { get; private set; }

    public bool EmailVerified { get; private set; }

    public ProfileLevel ProfileLevel { get; private set; }

    public string DisplayName { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public int FailedLoginAttempts { get; private set; }

    public DateTimeOffset? LockedUntil { get; private set; }

    public string? SecurityStamp { get; private set; }

    public IReadOnlyList<string> Roles => _roles;

    public IReadOnlyList<Consent> Consents => _consents;

    public IReadOnlyList<MfaFactor> MfaFactors => _mfaFactors;

    public bool MfaEnabled => _mfaFactors.Any(f => f.ActivatedAt is not null);

    public static User Register(Guid id, Email email, string? passwordHash, DateTimeOffset now)
    {
        Guard.NotNullOrWhiteSpace(email.Value, nameof(email));
        var user = new User(id, email, passwordHash, now) { SecurityStamp = NewStamp() };
        user.RaiseDomainEvent(new UserRegistered(id, email.Value, now));
        return user;
    }

    public Result VerifyEmail(DateTimeOffset now)
    {
        if (EmailVerified) return Result.Failure(Error.Conflict("email.alreadyVerified", "Email is already verified."));
        EmailVerified = true;
        if (Status == UserStatus.PendingVerification) Status = UserStatus.Active;
        UpdatedAt = now;
        RaiseDomainEvent(new EmailVerified(Id, now));
        return Result.Success();
    }

    public Result ChangePassword(string newPasswordHash, DateTimeOffset now)
    {
        if (Status == UserStatus.Deleted) return Result.Failure(Error.Validation("user.deleted", "User is deleted."));
        PasswordHash = newPasswordHash;
        SecurityStamp = NewStamp();
        UpdatedAt = now;
        return Result.Success();
    }

    /// <summary>Updates the optional display name (trimmed, bounded). Empty clears it.</summary>
    public Result SetDisplayName(string? displayName, DateTimeOffset now)
    {
        if (Status == UserStatus.Deleted) return Result.Failure(Error.Validation("user.deleted", "User is deleted."));
        var trimmed = (displayName ?? string.Empty).Trim();
        if (trimmed.Length > 120)
            return Result.Failure(Error.Validation("profile.display_name_too_long", "Display name is too long."));
        DisplayName = trimmed;
        UpdatedAt = now;
        return Result.Success();
    }

    public Result AssignRole(string role, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(role)) return Result.Failure(Error.Validation("role.required", "Role is required."));
        var canonical = Velora.Identity.Domain.Roles.Canonicalize(role);
        if (canonical is null) return Result.Failure(Error.Validation("role.invalid", "Unknown role."));
        if (!_roles.Contains(canonical, StringComparer.OrdinalIgnoreCase))
        {
            _roles.Add(canonical);
            // Roles are baked into the auth cookie; bump the stamp so an existing session with
            // the old role snapshot is rejected on the next request.
            SecurityStamp = NewStamp();
        }

        UpdatedAt = now;
        return Result.Success();
    }

    public void RemoveRole(string role, DateTimeOffset now)
    {
        if (_roles.RemoveAll(r => r.Equals(role, StringComparison.OrdinalIgnoreCase)) > 0)
        {
            SecurityStamp = NewStamp();
        }

        UpdatedAt = now;
    }

    public bool HasRole(string role) => _roles.Contains(role, StringComparer.OrdinalIgnoreCase);

    public bool IsStaff => _roles.Any(r => global::Velora.Identity.Domain.Roles.IsStaff(r));

    public void AdvanceProfile(ProfileLevel level, DateTimeOffset now)
    {
        if ((int)level > (int)ProfileLevel) ProfileLevel = level;
        UpdatedAt = now;
    }

    public void AddConsent(Consent consent, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(consent);
        _consents.RemoveAll(c => c.Type == consent.Type);
        _consents.Add(consent);
        UpdatedAt = now;
    }

    public Result RecordFailedLogin(int maxAttempts, TimeSpan lockout, DateTimeOffset now)
    {
        FailedLoginAttempts++;
        if (FailedLoginAttempts >= maxAttempts)
        {
            LockedUntil = now + lockout;
            Status = UserStatus.Locked;
        }
        UpdatedAt = now;
        return Result.Success();
    }

    public void RecordSuccessfulLogin(DateTimeOffset now)
    {
        FailedLoginAttempts = 0;
        LockedUntil = null;
        if (Status == UserStatus.Locked) Status = UserStatus.Active;
        UpdatedAt = now;
    }

    public bool IsLockedOut(DateTimeOffset now) => Status == UserStatus.Locked && (LockedUntil is null || LockedUntil > now);

    public bool CanAuthenticate(DateTimeOffset now) =>
        Status == UserStatus.Active && EmailVerified && !IsLockedOut(now) && PasswordHash is not null;

    public Result Unlock(DateTimeOffset now)
    {
        if (Status != UserStatus.Locked) return Result.Failure(Error.Conflict("user.notLocked", "User is not locked."));
        Status = EmailVerified ? UserStatus.Active : UserStatus.PendingVerification;
        FailedLoginAttempts = 0;
        LockedUntil = null;
        UpdatedAt = now;
        return Result.Success();
    }

    public void Disable(DateTimeOffset now) { Status = UserStatus.Disabled; SecurityStamp = NewStamp(); UpdatedAt = now; }

    public Result RequestDeletion(DateTimeOffset now)
    {
        Status = UserStatus.Deleted;
        SecurityStamp = NewStamp();
        UpdatedAt = now;
        return Result.Success();
    }

    public Result EnrollMfa(MfaFactor factor, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(factor);
        var existing = _mfaFactors.FirstOrDefault(f => f.Type == factor.Type && f.Label == factor.Label);
        if (existing is not null)
        {
            if (existing.ActivatedAt is not null)
                return Result.Failure(Error.Conflict("mfa.alreadyEnrolled", "MFA factor already enrolled."));
            // A pending (never verified) enrollment can be restarted with a fresh secret.
            _mfaFactors.Remove(existing);
        }

        _mfaFactors.Add(factor);
        UpdatedAt = now;
        return Result.Success();
    }

    /// <summary>Marks a pending factor active only after the user proved possession of the code.</summary>
    public Result ActivateMfa(MfaFactorType type, DateTimeOffset now)
    {
        var index = _mfaFactors.FindIndex(f => f.Type == type);
        if (index < 0) return Result.Failure(Error.Validation("mfa.notEnrolled", "MFA not enrolled."));
        var factor = _mfaFactors[index];
        if (factor.ActivatedAt is null)
        {
            _mfaFactors[index] = factor with { ActivatedAt = now };
            UpdatedAt = now;
        }

        return Result.Success();
    }

    /// <summary>Removes a used one-time recovery code so it can never be replayed.</summary>
    public bool ConsumeRecoveryCode(string hash, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(hash)) return false;
        for (var index = 0; index < _mfaFactors.Count; index++)
        {
            var factor = _mfaFactors[index];
            if (factor.ActivatedAt is null) continue;
            if (!factor.RecoveryCodeHashes.Contains(hash, StringComparer.OrdinalIgnoreCase)) continue;
            var remaining = factor.RecoveryCodeHashes
                .Where(code => !code.Equals(hash, StringComparison.OrdinalIgnoreCase))
                .ToArray();
            _mfaFactors[index] = factor with { RecoveryCodeHashes = remaining };
            UpdatedAt = now;
            return true;
        }

        return false;
    }

    private static string NewStamp() => Convert.ToBase64String(Guid.NewGuid().ToByteArray());
}

/// <summary>MFA factor. Secret is encrypted at rest in infrastructure; never logged.</summary>
public sealed record MfaFactor(
    MfaFactorType Type,
    string Label,
    string ProtectedSecret,
    IReadOnlyList<string> RecoveryCodeHashes,
    DateTimeOffset? ActivatedAt = null);


