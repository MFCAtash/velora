using Velora.Api.Infrastructure;

namespace Velora.UnitTests.Infrastructure;

/// <summary>
/// Guards the P5 cloud migration task contract: `Velora__MigrateOnly=true` applies migrations
/// (and seeders) for every module in the documented order and then exits, while the legacy
/// `SeedOnly` job never mutates schema and Development keeps its historical boot order.
/// </summary>
public sealed class StartupPlanTests
{
    [Fact]
    public void Migrate_only_wins_over_seed_only_and_development()
    {
        var mode = StartupPlan.ResolveMode(
            openApiOnly: false,
            migrateOnly: true,
            seedOnly: true,
            isDevelopment: true);

        Assert.Equal(StartupMode.MigrateOnly, mode);
    }

    [Fact]
    public void Migrate_only_still_runs_when_openapi_only_is_also_set()
    {
        var mode = StartupPlan.ResolveMode(
            openApiOnly: true,
            migrateOnly: true,
            seedOnly: false,
            isDevelopment: false);

        Assert.Equal(StartupMode.MigrateOnly, mode);
    }

    [Fact]
    public void Seed_only_wins_over_development_initialization()
    {
        var mode = StartupPlan.ResolveMode(
            openApiOnly: false,
            migrateOnly: false,
            seedOnly: true,
            isDevelopment: true);

        Assert.Equal(StartupMode.SeedOnly, mode);
    }

    [Fact]
    public void Serve_mode_is_used_outside_development_and_when_openapi_only()
    {
        Assert.Equal(
            StartupMode.Serve,
            StartupPlan.ResolveMode(openApiOnly: false, migrateOnly: false, seedOnly: false, isDevelopment: false));
        Assert.Equal(
            StartupMode.Serve,
            StartupPlan.ResolveMode(openApiOnly: true, migrateOnly: false, seedOnly: false, isDevelopment: true));
        Assert.Equal(
            StartupMode.DevelopmentInitialize,
            StartupPlan.ResolveMode(openApiOnly: false, migrateOnly: false, seedOnly: false, isDevelopment: true));
    }

    [Fact]
    public void Migrate_only_applies_all_six_modules_in_documented_order()
    {
        var steps = StartupPlan.StepsFor(StartupMode.MigrateOnly);

        Assert.Equal(
            [
                StartupModule.Catalog,
                StartupModule.Commerce,
                StartupModule.Inventory,
                StartupModule.Identity,
                StartupModule.Platform,
                StartupModule.Content,
            ],
            steps.Select(step => step.Module));
        Assert.All(steps, step => Assert.True(step.ApplyMigrations));
    }

    [Fact]
    public void Seed_only_covers_every_seeded_module_without_applying_migrations()
    {
        var steps = StartupPlan.StepsFor(StartupMode.SeedOnly);

        Assert.Equal(
            [
                StartupModule.Catalog,
                StartupModule.Commerce,
                StartupModule.Platform,
                StartupModule.Content,
            ],
            steps.Select(step => step.Module));
        Assert.All(steps, step => Assert.False(step.ApplyMigrations));
    }

    [Fact]
    public void Development_initialization_keeps_its_historical_order()
    {
        var steps = StartupPlan.StepsFor(StartupMode.DevelopmentInitialize);

        Assert.Equal(
            [
                StartupModule.Catalog,
                StartupModule.Commerce,
                StartupModule.Inventory,
                StartupModule.Platform,
                StartupModule.Content,
                StartupModule.Identity,
            ],
            steps.Select(step => step.Module));
        Assert.All(steps, step => Assert.True(step.ApplyMigrations));
    }

    [Fact]
    public void Serve_mode_has_no_startup_steps()
    {
        Assert.Empty(StartupPlan.StepsFor(StartupMode.Serve));
    }
}
