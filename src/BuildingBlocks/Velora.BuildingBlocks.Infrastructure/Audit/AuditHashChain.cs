using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Tamper-evidence for the append-only audit log: each row hashes its own fields plus the previous
/// row's hash, so editing or removing a row breaks every subsequent hash.
/// </summary>
/// <remarks>
/// Hashing happens per transaction and reads the latest committed hash, so two writers committing
/// concurrently can produce a fork (two rows sharing a <c>previous_hash</c>). The chain is verified
/// by re-walking rows in <c>id</c> order; serialising writers with a PostgreSQL advisory lock is a
/// documented follow-up (ADR-019).
/// </remarks>
public static class AuditHashChain
{
    private const string Version = "v1";

    /// <summary>Computes the SHA-256 hex hash of an entry using its current field values.</summary>
    public static string Compute(AuditEntry entry)
    {
        ArgumentNullException.ThrowIfNull(entry);

        var canonical = string.Join(
            '\u001f',
            Version,
            entry.OccurredAt.UtcDateTime.ToString("O", CultureInfo.InvariantCulture),
            entry.Category,
            entry.Module,
            entry.ActorUserId?.ToString() ?? string.Empty,
            entry.ActorLabel ?? string.Empty,
            entry.Action,
            entry.Resource,
            entry.ResourceId ?? string.Empty,
            entry.Outcome,
            entry.CorrelationId ?? string.Empty,
            entry.IpAddress ?? string.Empty,
            entry.Changes ?? string.Empty,
            entry.PreviousHash);

        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(canonical)));
    }
}
