using Velora.Catalog.Infrastructure;
using Velora.Commerce.Infrastructure;
using Velora.Content.Infrastructure;
using Velora.Identity.Infrastructure;
using Velora.Inventory.Infrastructure;
using Velora.Platform.Infrastructure;

namespace Velora.Api.Infrastructure;

/// <summary>What the API process should do after building the application.</summary>
public enum StartupMode
{
    /// <summary>Bind Kestrel and serve requests without touching the database.</summary>
    Serve,

    /// <summary>One-off cloud migration task: apply every module's migrations + reference seed, then exit.</summary>
    MigrateOnly,

    /// <summary>Legacy migration job: seed reference data only, then exit.</summary>
    SeedOnly,

    /// <summary>Development convenience: migrate and seed every module (with retry), then serve.</summary>
    DevelopmentInitialize,
}

/// <summary>Modules in the Velora bounded contexts, in documented migration order.</summary>
public enum StartupModule
{
    Catalog,
    Commerce,
    Inventory,
    Identity,
    Platform,
    Content,
}

public sealed record StartupStep(StartupModule Module, bool ApplyMigrations);

/// <summary>
/// Pure startup-mode and ordered module plan shared by <c>Program.cs</c> and unit tests.
/// Keeping the order here makes it impossible for the ECS migrate task and local development
/// to drift apart: MigrateOnly covers all six modules, SeedOnly never mutates schema, and the
/// Development reset keeps its historical order.
/// </summary>
public static class StartupPlan
{
    public static StartupMode ResolveMode(bool openApiOnly, bool migrateOnly, bool seedOnly, bool isDevelopment)
    {
        // Explicit job flags win over everything, including OpenApiOnly; a migrate task must fail
        // loudly rather than silently serve if both happen to be set.
        if (migrateOnly)
        {
            return StartupMode.MigrateOnly;
        }

        if (seedOnly)
        {
            return StartupMode.SeedOnly;
        }

        return isDevelopment && !openApiOnly
            ? StartupMode.DevelopmentInitialize
            : StartupMode.Serve;
    }

    public static IReadOnlyList<StartupStep> StepsFor(StartupMode mode) => mode switch
    {
        // Documented order: Catalog -> Commerce -> Inventory -> Identity -> Platform -> Content.
        StartupMode.MigrateOnly =>
        [
            new(StartupModule.Catalog, ApplyMigrations: true),
            new(StartupModule.Commerce, ApplyMigrations: true),
            new(StartupModule.Inventory, ApplyMigrations: true),
            new(StartupModule.Identity, ApplyMigrations: true),
            new(StartupModule.Platform, ApplyMigrations: true),
            new(StartupModule.Content, ApplyMigrations: true),
        ],
        // `dotnet ef` already applied the schema; seed the reference data of every module that has
        // a seeder without mutating schema outside the reviewed migration step.
        StartupMode.SeedOnly =>
        [
            new(StartupModule.Catalog, ApplyMigrations: false),
            new(StartupModule.Commerce, ApplyMigrations: false),
            new(StartupModule.Platform, ApplyMigrations: false),
            new(StartupModule.Content, ApplyMigrations: false),
        ],
        // Historical development boot order (Platform/Content before Identity).
        StartupMode.DevelopmentInitialize =>
        [
            new(StartupModule.Catalog, ApplyMigrations: true),
            new(StartupModule.Commerce, ApplyMigrations: true),
            new(StartupModule.Inventory, ApplyMigrations: true),
            new(StartupModule.Platform, ApplyMigrations: true),
            new(StartupModule.Content, ApplyMigrations: true),
            new(StartupModule.Identity, ApplyMigrations: true),
        ],
        _ => [],
    };
}

/// <summary>Executes a <see cref="StartupPlan"/> against the service provider.</summary>
public static class StartupPlanExecutor
{
    public static async Task RunAsync(
        IServiceProvider services,
        StartupMode mode,
        IConfiguration configuration,
        CancellationToken cancellationToken = default)
    {
        foreach (var step in StartupPlan.StepsFor(mode))
        {
            await InitializeAsync(services, step.Module, step.ApplyMigrations, configuration, cancellationToken);
        }
    }

    private static Task InitializeAsync(
        IServiceProvider services,
        StartupModule module,
        bool applyMigrations,
        IConfiguration configuration,
        CancellationToken cancellationToken) => module switch
    {
        StartupModule.Catalog => services.InitializeCatalogAsync(applyMigrations, cancellationToken),
        StartupModule.Commerce => services.InitializeCommerceAsync(applyMigrations, configuration, cancellationToken),
        StartupModule.Inventory => services.InitializeInventoryAsync(applyMigrations, cancellationToken),
        StartupModule.Identity => services.InitializeIdentityAsync(applyMigrations, cancellationToken),
        StartupModule.Platform => services.InitializePlatformAsync(applyMigrations, configuration, cancellationToken),
        StartupModule.Content => services.InitializeContentAsync(applyMigrations, cancellationToken),
        _ => throw new ArgumentOutOfRangeException(nameof(module), module, "Unknown startup module."),
    };
}
