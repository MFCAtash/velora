using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Velora.BuildingBlocks.Infrastructure.DesignTime;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Design-time factory for <c>dotnet ef</c>. Honours the deploy job's environment variables and
/// keeps the module's history table inside its own schema (same as runtime DI).
/// </summary>
public sealed class CommerceDbContextFactory : IDesignTimeDbContextFactory<CommerceDbContext>
{
    public CommerceDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<CommerceDbContext>()
            .UseNpgsql(
                DesignTimeConnection.Resolve("Commerce"),
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "commerce"))
            .Options;

        return new CommerceDbContext(options);
    }
}
