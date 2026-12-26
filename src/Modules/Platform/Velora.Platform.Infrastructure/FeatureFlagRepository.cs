using Microsoft.EntityFrameworkCore;
using Velora.Platform.Application.FeatureFlags;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Infrastructure;

public sealed class FeatureFlagRepository(PlatformDbContext dbContext) : IFeatureFlagRepository
{
    public Task<FeatureFlag?> GetAsync(string key, string environment, CancellationToken cancellationToken = default) =>
        dbContext.FeatureFlags.FirstOrDefaultAsync(
            flag => flag.Key == key && flag.Environment == environment,
            cancellationToken);

    public async Task<IReadOnlyList<FeatureFlag>> ListAsync(string environment, CancellationToken cancellationToken = default) =>
        await dbContext.FeatureFlags
            .AsNoTracking()
            .Where(flag => flag.Environment == environment)
            .OrderBy(flag => flag.Key)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

    public async Task AddAsync(FeatureFlag flag, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(flag);
        await dbContext.FeatureFlags.AddAsync(flag, cancellationToken).ConfigureAwait(false);
    }
}

public sealed class PlatformUnitOfWork(PlatformDbContext dbContext) : IPlatformUnitOfWork
{
    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) =>
        dbContext.SaveChangesAsync(cancellationToken);
}
