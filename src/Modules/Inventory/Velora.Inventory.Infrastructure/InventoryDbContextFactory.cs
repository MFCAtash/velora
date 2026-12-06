using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Velora.Inventory.Infrastructure;

/// <summary>Design-time factory for `dotnet ef`. No DB connection needed to scaffold migrations.</summary>
public sealed class InventoryDbContextFactory : IDesignTimeDbContextFactory<InventoryDbContext>
{
    public InventoryDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<InventoryDbContext>()
            .UseNpgsql(
                "Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev",
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "inventory"))
            .Options;
        return new InventoryDbContext(options);
    }
}
