using Microsoft.EntityFrameworkCore;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>Durable EF `identity.users`. Idempotent. No PII logging; no price/VIN. PII minimize + soft-delete.</summary>
public sealed class EfUserRepository(IdentityDbContext db) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        db.Users.Include(u => u.Consents).Include(u => u.MfaFactors).FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

    public Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default)
    {
        var normalized = email.Trim().ToLowerInvariant();
        return db.Users.Include(u => u.Consents).Include(u => u.MfaFactors)
            .FirstOrDefaultAsync(u => u.Email.Value == normalized, cancellationToken);
    }

    public Task AddAsync(User user, CancellationToken cancellationToken = default)
    {
        db.Users.Add(user);
        return db.SaveChangesAsync(cancellationToken);
    }

    public Task UpdateAsync(User user, CancellationToken cancellationToken = default) => db.SaveChangesAsync(cancellationToken);
}
