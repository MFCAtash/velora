using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

public sealed class UserPrivacyService(IdentityDbContext db, IClock clock) : IUserPrivacyService
{
    public async Task<string?> ExportAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        // Owned collections are loaded automatically; the public projections are ignored by EF.
        var user = await db.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null) return null;

        // No secrets/PII-sensitive fields: no PasswordHash, ProtectedSecret, RecoveryCodeHashes, tokens.
        var export = new
        {
            id = user.Id,
            email = user.Email.Value,
            emailVerified = user.EmailVerified,
            status = user.Status.ToString(),
            profileLevel = user.ProfileLevel.ToString(),
            displayName = user.DisplayName,
            roles = user.Roles,
            consents = user.Consents.Select(c => new { c.Type, c.Version, c.Granted, c.At }),
            mfaFactors = user.MfaFactors.Select(m => new { m.Type, m.Label }), // no protected_secret / recovery hashes
            createdAt = user.CreatedAt,
            updatedAt = user.UpdatedAt,
        };

        return JsonSerializer.Serialize(export);
    }

    public async Task<bool> RequestDeletionAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (user is null) return false;

        user.RequestDeletion(clock.UtcNow);

        // Revoke all sessions.
        var sessions = await db.Sessions.Where(s => s.UserId == userId && s.RevokedAt == null).ToListAsync(cancellationToken);
        foreach (var s in sessions) s.Revoke(clock.UtcNow);

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }
}
