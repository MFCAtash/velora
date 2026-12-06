using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Velora.BuildingBlocks.Infrastructure.DesignTime;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// Design-time factory for <c>dotnet ef</c>. Honours the deploy job's environment variables and
/// keeps the module's history table inside its own schema (same as runtime DI).
/// </summary>
public sealed class IdentityDbContextFactory : IDesignTimeDbContextFactory<IdentityDbContext>
{
    public IdentityDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<IdentityDbContext>()
            .UseNpgsql(
                DesignTimeConnection.Resolve("Identity"),
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "identity"))
            .Options;

        return new IdentityDbContext(options);
    }
}
