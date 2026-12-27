using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Velora.BuildingBlocks.Domain;
using Velora.Platform.Application.FeatureFlags;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Infrastructure;

public static class PlatformStartupExtensions
{
    /// <summary>
    /// Applies pending migrations (development/demo only) and seeds the flag catalog for the
    /// resolved environment (code-owned defaults; content flags enabled by decision, private 6C off).
    /// Existing rows are never overwritten.
    /// </summary>
    public static async Task InitializePlatformAsync(
        this IServiceProvider services,
        bool applyMigrations,
        IConfiguration? configuration = null,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<PlatformDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        if (applyMigrations)
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
        }

        var effectiveConfiguration = configuration ?? scope.ServiceProvider.GetService<IConfiguration>();
        var hostEnvironment = scope.ServiceProvider.GetService<IHostEnvironment>()?.EnvironmentName;
        var environment = PlatformEnvironment.Resolve(
            effectiveConfiguration?[PlatformEnvironment.ConfigurationKey],
            hostEnvironment);

        await FeatureFlagSeeder.SeedAsync(dbContext, clock, environment, cancellationToken);
    }
}

public static class FeatureFlagSeeder
{
    /// <summary>Seeds catalog flags using each definition default; never updates an existing row.</summary>
    public static async Task SeedAsync(
        PlatformDbContext dbContext,
        IClock clock,
        string environment,
        CancellationToken cancellationToken = default)
    {
        var existingKeys = await dbContext.FeatureFlags
            .AsNoTracking()
            .Where(flag => flag.Environment == environment)
            .Select(flag => flag.Key)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        var existing = existingKeys.ToHashSet(StringComparer.Ordinal);

        var added = false;
        foreach (var definition in FeatureFlagCatalog.All)
        {
            if (existing.Contains(definition.Key))
            {
                continue;
            }

            var created = FeatureFlag.Create(
                definition.Key,
                environment,
                enabled: definition.DefaultEnabled,
                rolloutPercentage: definition.DefaultEnabled ? 100 : 0,
                allowedRoles: null,
                killSwitch: false,
                definition.Description,
                definition.IsPublic,
                updatedBy: "system",
                clock);
            if (created.IsSuccess)
            {
                dbContext.FeatureFlags.Add(created.Value);
                added = true;
            }
        }

        if (added)
        {
            await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }
    }
}
