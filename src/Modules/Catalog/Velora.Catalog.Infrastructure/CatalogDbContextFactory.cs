using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Velora.BuildingBlocks.Infrastructure.DesignTime;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Design-time factory for <c>dotnet ef</c>. Honours the deploy job's environment variables and
/// keeps the module's history table inside its own schema (same as runtime DI), so
/// <c>database update</c> and the running API agree on what has been applied.
/// </summary>
public sealed class CatalogDbContextFactory : IDesignTimeDbContextFactory<CatalogDbContext>
{
    public CatalogDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<CatalogDbContext>()
            .UseNpgsql(
                DesignTimeConnection.Resolve("Catalog"),
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "catalog"))
            .Options;

        return new CatalogDbContext(options);
    }
}
