using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Velora.Catalog.Infrastructure;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Infrastructure;
using Velora.Inventory.Infrastructure;

namespace Velora.UnitTests.Infrastructure;

/// <summary>
/// Guards the migration job's contract with <c>dotnet ef</c>: the design-time factory must read
/// the deploy job's connection string and keep the history table inside the module schema.
/// A regression here makes the job migrate the wrong database or re-apply migrations forever.
/// </summary>
public sealed class DesignTimeFactoryTests
{
    [Theory]
    [InlineData("Catalog", "catalog")]
    [InlineData("Commerce", "commerce")]
    [InlineData("Inventory", "inventory")]
    [InlineData("Identity", "identity")]
    public void Factory_honours_environment_and_schema_qualified_history_table(string module, string schema)
    {
        var variable = $"VELORA_{module.ToUpperInvariant()}_CONNECTION";
        var previous = Environment.GetEnvironmentVariable(variable);
        try
        {
            Environment.SetEnvironmentVariable(
                variable,
                $"Host=design-host;Port=5544;Database=design_{schema};Username=u;Password=p");

            using var context = CreateContext(module);

            Assert.Equal($"design_{schema}", context.Database.GetDbConnection().Database);
            Assert.Equal("tcp://design-host:5544", context.Database.GetDbConnection().DataSource);

            var options = context.GetService<IDbContextOptions>()
                .Extensions.OfType<RelationalOptionsExtension>().Single();
            Assert.Equal("__ef_migrations_history", options.MigrationsHistoryTableName);
            Assert.Equal(schema, options.MigrationsHistoryTableSchema);
        }
        finally
        {
            Environment.SetEnvironmentVariable(variable, previous);
        }
    }

    private static DbContext CreateContext(string module) => module switch
    {
        "Catalog" => new CatalogDbContextFactory().CreateDbContext([]),
        "Commerce" => new CommerceDbContextFactory().CreateDbContext([]),
        "Inventory" => new InventoryDbContextFactory().CreateDbContext([]),
        "Identity" => new IdentityDbContextFactory().CreateDbContext([]),
        _ => throw new ArgumentOutOfRangeException(nameof(module), module, "Unknown module."),
    };
}
