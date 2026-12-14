using System.Globalization;
using System.Reflection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Metadata;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Records create/update/delete of aggregates marked <see cref="IAuditable"/> into the shared
/// append-only audit table, in the same transaction as the change (ADR-019).
/// </summary>
/// <remarks>
/// Deliberately opt-in per aggregate; infrastructure rows (outbox, inbox, audit) and read models are
/// never audited. Only changed scalar properties are captured. Sensitive properties — marked with
/// <see cref="AuditMaskedAttribute"/> or matching a conservative name denylist — are recorded as
/// masked, so "it changed" is auditable without leaking hashes, tokens or ciphertext.
/// </remarks>
public sealed class AuditChangeInterceptor(IClock clock, IAuditContext? auditContext = null)
    : SaveChangesInterceptor
{
    private static readonly string[] MaskedNameFragments =
        ["password", "secret", "token", "cipher", "hash", "recovery", "securitystamp"];

    private readonly IAuditContext _auditContext = auditContext ?? new NullAuditContext();

    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        var dbContext = eventData.Context;
        if (dbContext is not null)
        {
            var rows = BuildRows(dbContext, LatestHash(dbContext));
            if (rows.Count > 0)
            {
                dbContext.Set<AuditEntry>().AddRange(rows);
            }
        }

        return base.SavingChanges(eventData, result);
    }

    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        var dbContext = eventData.Context;
        if (dbContext is not null)
        {
            var latest = await dbContext.Set<AuditEntry>()
                .AsNoTracking()
                .OrderByDescending(x => x.Id)
                .Select(x => x.EventHash)
                .FirstOrDefaultAsync(cancellationToken)
                .ConfigureAwait(false);

            var rows = BuildRows(dbContext, latest ?? string.Empty);
            if (rows.Count > 0)
            {
                dbContext.Set<AuditEntry>().AddRange(rows);
            }
        }

        return await base.SavingChangesAsync(eventData, result, cancellationToken).ConfigureAwait(false);
    }

    private static string LatestHash(DbContext dbContext) =>
        dbContext.Set<AuditEntry>()
            .AsNoTracking()
            .OrderByDescending(x => x.Id)
            .Select(x => x.EventHash)
            .FirstOrDefault() ?? string.Empty;

    private List<AuditEntry> BuildRows(DbContext dbContext, string latestHash)
    {
        var rows = new List<AuditEntry>();
        var previousHash = latestHash;
        var now = clock.UtcNow;
        var module = ModuleName(dbContext);

        foreach (var entry in dbContext.ChangeTracker.Entries())
        {
            if (entry.Entity is not IAuditable)
            {
                continue;
            }

            if (entry.State is not (EntityState.Added or EntityState.Modified or EntityState.Deleted))
            {
                continue;
            }

            var action = entry.State switch
            {
                EntityState.Added => "create",
                EntityState.Modified => "update",
                _ => "delete",
            };

            var changes = entry.State == EntityState.Modified
                ? ModifiedChanges(entry)
                : SnapshotChanges(entry);

            // An update that only touched masked/ignored properties still changed the row, so it is
            // recorded — just without a delta.
            var row = new AuditEntry
            {
                OccurredAt = now,
                Category = AuditLogCategories.Change,
                Module = module,
                ActorUserId = _auditContext.ActorUserId,
                ActorLabel = _auditContext.ActorLabel,
                Action = action,
                Resource = entry.Metadata.ClrType.Name,
                ResourceId = ResourceId(entry),
                Outcome = "success",
                CorrelationId = _auditContext.CorrelationId,
                IpAddress = _auditContext.IpAddress,
                Changes = changes.Count == 0 ? null : OutboxJson.Serialize(changes),
                PreviousHash = previousHash,
            };
            row.EventHash = AuditHashChain.Compute(row);
            previousHash = row.EventHash;
            rows.Add(row);
        }

        return rows;
    }

    private static List<AuditChange> ModifiedChanges(EntityEntry entry)
    {
        var changes = new List<AuditChange>();
        foreach (var property in entry.Properties)
        {
            if (property.Metadata.IsShadowProperty() || property.Metadata.IsPrimaryKey() || !property.IsModified)
            {
                continue;
            }

            if (Equals(property.OriginalValue, property.CurrentValue))
            {
                continue;
            }

            if (!TryFormat(property.OriginalValue, out var before) ||
                !TryFormat(property.CurrentValue, out var after))
            {
                continue;
            }

            var masked = IsMasked(property.Metadata);
            changes.Add(new AuditChange(
                property.Metadata.Name,
                masked ? null : before,
                masked ? null : after,
                masked));
        }

        return changes;
    }

    private static List<AuditChange> SnapshotChanges(EntityEntry entry)
    {
        var isDelete = entry.State == EntityState.Deleted;
        var changes = new List<AuditChange>();

        foreach (var property in entry.Properties)
        {
            if (property.Metadata.IsShadowProperty() || property.Metadata.IsPrimaryKey())
            {
                continue;
            }

            var value = isDelete ? property.OriginalValue : property.CurrentValue;
            if (value is null || !TryFormat(value, out var text))
            {
                continue;
            }

            var masked = IsMasked(property.Metadata);
            var safe = masked ? null : text;
            changes.Add(new AuditChange(
                property.Metadata.Name,
                isDelete ? safe : null,
                isDelete ? null : safe,
                masked));
        }

        return changes;
    }

    private static bool IsMasked(IProperty property)
    {
        if (property.PropertyInfo?.GetCustomAttribute<AuditMaskedAttribute>(inherit: true) is not null)
        {
            return true;
        }

        return MaskedNameFragments.Any(fragment =>
            property.Name.Contains(fragment, StringComparison.OrdinalIgnoreCase));
    }

    private static string? ResourceId(EntityEntry entry)
    {
        var key = entry.Properties.FirstOrDefault(p => p.Metadata.IsPrimaryKey());
        if (key is null)
        {
            return null;
        }

        var value = key.CurrentValue ?? key.OriginalValue;
        return TryFormat(value, out var text) ? text : null;
    }

    private static bool TryFormat(object? value, out string? text)
    {
        switch (value)
        {
            case null:
                text = null;
                return true;
            case string stringValue:
                text = Truncate(stringValue);
                return true;
            case Guid guid:
                text = guid.ToString();
                return true;
            case DateTimeOffset dateTimeOffset:
                text = dateTimeOffset.ToString("O", CultureInfo.InvariantCulture);
                return true;
            case DateTime dateTime:
                text = dateTime.ToString("O", CultureInfo.InvariantCulture);
                return true;
            case bool boolean:
                text = boolean ? "true" : "false";
                return true;
            case byte or sbyte or short or ushort or int or uint or long or ulong or float or double or decimal:
                text = Convert.ToString(value, CultureInfo.InvariantCulture);
                return true;
            default:
                if (value.GetType().IsEnum)
                {
                    text = value.ToString();
                    return true;
                }

                text = null;
                return false;
        }
    }

    private static string Truncate(string value) =>
        value.Length <= 512 ? value : value[..512];

    private static string ModuleName(DbContext dbContext)
    {
        const string suffix = "DbContext";
        var name = dbContext.GetType().Name;
        return name.EndsWith(suffix, StringComparison.Ordinal) ? name[..^suffix.Length] : name;
    }
}
