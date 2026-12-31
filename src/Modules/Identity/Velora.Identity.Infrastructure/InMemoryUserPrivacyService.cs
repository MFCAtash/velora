using System.Text.Json;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>Non-EF fallback privacy service (used when Identity runs without a database).</summary>
public sealed class InMemoryUserPrivacyService(IUserRepository users, ISessionStore sessions, IClock clock)
    : IUserPrivacyService
{
    public async Task<string?> ExportAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return null;
        var export = new
        {
            id = user.Id,
            email = user.Email.Value,
            emailVerified = user.EmailVerified,
            status = user.Status.ToString(),
            profileLevel = user.ProfileLevel.ToString(),
            displayName = user.DisplayName,
            roles = user.Roles,
            createdAt = user.CreatedAt,
            updatedAt = user.UpdatedAt,
        };
        return JsonSerializer.Serialize(export);
    }

    public async Task<bool> RequestDeletionAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await users.GetByIdAsync(userId, cancellationToken).ConfigureAwait(false);
        if (user is null) return false;
        user.RequestDeletion(clock.UtcNow);
        await users.UpdateAsync(user, cancellationToken).ConfigureAwait(false);
        await sessions.RevokeAllForUserAsync(userId, clock.UtcNow, cancellationToken).ConfigureAwait(false);
        return true;
    }
}
