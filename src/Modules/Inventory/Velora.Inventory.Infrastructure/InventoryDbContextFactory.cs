using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Velora.BuildingBlocks.Infrastructure.DesignTime;

namespace Velora.Inventory.Infrastructure;

/// <summary>
/// Design-time factory for <c>dotnet ef</c>. Honours the deploy job's environment variables and
/// keeps the module's history table inside its own schema (same as runtime DI).
/// </summary>
public sealed class InventoryDbContextFactory : IDesignTimeDbContextFactory<InventoryDbContext>
{
    public InventoryDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<InventoryDbContext>()
            .UseNpgsql(
                DesignTimeConnection.Resolve("Inventory"),
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "inventory"))
            .Options;

        return new InventoryDbContext(options);
    }
}
