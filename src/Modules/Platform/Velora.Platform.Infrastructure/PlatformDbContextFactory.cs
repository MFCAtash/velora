using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Velora.BuildingBlocks.Infrastructure.DesignTime;

namespace Velora.Platform.Infrastructure;

/// <summary>Design-time factory for <c>dotnet ef</c>; keeps history in <c>platform.__ef_migrations_history</c>.</summary>
public sealed class PlatformDbContextFactory : IDesignTimeDbContextFactory<PlatformDbContext>
{
    public PlatformDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<PlatformDbContext>()
            .UseNpgsql(
                DesignTimeConnection.Resolve("Platform"),
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "platform"))
            .Options;

        return new PlatformDbContext(options);
    }
}
