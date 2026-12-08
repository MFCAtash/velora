using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>Durable EF `identity.users`. Idempotent. No PII logging; no price/VIN. PII minimize + soft-delete.</summary>
public sealed class EfUserRepository(IdentityDbContext db) : IUserRepository
{
    // Owned collections (_consents, _mfaFactors) are loaded automatically; the public
    // Consents/MfaFactors projections are intentionally ignored by EF, so no Include() here.
    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        db.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

    public Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        var normalized = email.Trim().ToLowerInvariant();
        var match = Email.Create(normalized);
        return db.Users.FirstOrDefaultAsync(u => u.Email == match, cancellationToken);
    }

    public Task AddAsync(User user, CancellationToken cancellationToken = default)
    {
        db.Users.Add(user);
        return db.SaveChangesAsync(cancellationToken);
    }

    public Task UpdateAsync(User user, CancellationToken cancellationToken = default) => db.SaveChangesAsync(cancellationToken);
}
