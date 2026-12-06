namespace Velora.Identity.Application;

/// <summary>PII policy (U4): minimize + no PII logging + retention + data-export/delete. No secrets/PII in output/logs.</summary>
public interface IUserPrivacyService
{
    /// <summary>GDPR-style export; excludes PasswordHash / ProtectedSecret / RecoveryCodeHashes / tokens.</summary>
    Task<string?> ExportAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>Soft-delete + revoke sessions + bump SecurityStamp; no PII retained where not required.</summary>
    Task<bool> RequestDeletionAsync(Guid userId, CancellationToken cancellationToken = default);
}

public sealed record PrivacyRetentionPolicy(
    TimeSpan SessionRetention,
    TimeSpan AuditRetention,
    TimeSpan OneTimeTokenRetention,
    bool PseudonymizeOnDelete);
