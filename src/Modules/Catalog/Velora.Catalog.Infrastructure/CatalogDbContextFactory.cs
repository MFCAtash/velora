using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Design-time factory for <c>dotnet ef</c>. Uses a local development connection string only.
/// </summary>
public sealed class CatalogDbContextFactory : IDesignTimeDbContextFactory<CatalogDbContext>
{
    public CatalogDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("VELORA_CATALOG_CONNECTION")
            ?? "Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev";

        var options = new DbContextOptionsBuilder<CatalogDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new CatalogDbContext(options);
    }
}
