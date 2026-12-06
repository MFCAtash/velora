using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Inventory.Application;

namespace Velora.Inventory.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInventoryApplication(this IServiceCollection services)
    {
        services.AddScoped<ReserveStockHandler>();
        return services;
    }

    public static IServiceCollection AddInventoryInfrastructure(
        this IServiceCollection services,
        Func<string> connectionStringFactory)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        services.AddDbContext<InventoryDbContext>((_, options) =>
            options.UseNpgsql(connectionStringFactory(), npgsql =>
                npgsql.MigrationsHistoryTable("__ef_migrations_history", "inventory")));

        services.AddScoped<IInventoryRepository, InventoryRepository>();
        services.AddScoped<IInventoryUnitOfWork, InventoryUnitOfWork>();
        // Durable production swap: Postgres-backed idempotency table; in-memory for local/tests.
        services.AddSingleton<IIdempotencyStore>(p => new InMemoryIdempotencyStore(p.GetRequiredService<IClock>()));

        services.AddHealthChecks().AddDbContextCheck<InventoryDbContext>("inventory-db", tags: ["ready", "db"]);
        return services;
    }

    public static IServiceCollection AddInventoryModule(
        this IServiceCollection services,
        IConfiguration configuration,
        string? connectionString = null)
    {
        services.AddInventoryApplication();
        services.AddInventoryInfrastructure(
            () => connectionString
                ?? configuration.GetConnectionString("Inventory")
                ?? configuration.GetConnectionString("Catalog")
                ?? throw new InvalidOperationException("ConnectionStrings:Inventory is not configured."));
        return services;
    }
}
