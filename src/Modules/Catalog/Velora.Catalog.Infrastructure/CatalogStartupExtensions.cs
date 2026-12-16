using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure;

public static class CatalogStartupExtensions
{
    /// <summary>
    /// Applies pending migrations and seeds reference data. Intended for local development and
    /// demo environments only; production migrations run as a separate deployment step.
    /// </summary>
    public static async Task InitializeCatalogAsync(
        this IServiceProvider services,
        bool applyMigrations,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        if (applyMigrations)
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
        }

        await CatalogSeeder.SeedAsync(dbContext, clock, cancellationToken);
        await VeloxiaVehicleImporter.ImportAsync(dbContext, clock, seedPath: null, cancellationToken);

        // Safety net after migrations/seed/restore: normal vehicle writes maintain the read model
        // in the same transaction, so this is idempotent and cheap for reference-sized catalogs.
        var searchIndexer = scope.ServiceProvider.GetRequiredService<IVehicleSearchIndexer>();
        await searchIndexer.ReindexAllAsync(cancellationToken);
    }
}
