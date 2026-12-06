using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Velora.Commerce.Infrastructure;

/// <summary>Design-time factory for <c>dotnet ef</c>. Development connection string only.</summary>
public sealed class CommerceDbContextFactory : IDesignTimeDbContextFactory<CommerceDbContext>
{
    public CommerceDbContext CreateDbContext(string[] args)
    {
        var connectionString =
            Environment.GetEnvironmentVariable("VELORA_COMMERCE_CONNECTION")
            ?? Environment.GetEnvironmentVariable("VELORA_CATALOG_CONNECTION")
            ?? "Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev";

        var options = new DbContextOptionsBuilder<CommerceDbContext>()
            .UseNpgsql(connectionString)
            .Options;

        return new CommerceDbContext(options);
    }
}
