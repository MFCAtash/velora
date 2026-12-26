using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Velora.BuildingBlocks.Infrastructure.DesignTime;

namespace Velora.Content.Infrastructure;

/// <summary>Design-time factory for <c>dotnet ef</c>; keeps history in <c>content.__ef_migrations_history</c>.</summary>
public sealed class ContentDbContextFactory : IDesignTimeDbContextFactory<ContentDbContext>
{
    public ContentDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<ContentDbContext>()
            .UseNpgsql(
                DesignTimeConnection.Resolve("Content"),
                npgsql => npgsql.MigrationsHistoryTable("__ef_migrations_history", "content"))
            .Options;

        return new ContentDbContext(options);
    }
}
