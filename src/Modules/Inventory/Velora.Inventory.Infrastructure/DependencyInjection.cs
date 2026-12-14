using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.Inventory.Application;
using Velora.Inventory.Application.OutboxHandlers;

namespace Velora.Inventory.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInventoryApplication(this IServiceCollection services)
    {
        services.AddScoped<ReserveStockHandler>();
        services.AddScoped<OrderConfirmedInventoryHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<OrderConfirmedInventoryHandler>());
        services.AddScoped<OrderCancelledInventoryHandler>();
        services.AddScoped<IOutboxHandler>(sp => sp.GetRequiredService<OrderCancelledInventoryHandler>());
        return services;
    }

    public static IServiceCollection AddInventoryInfrastructure(
        this IServiceCollection services,
        Func<string> connectionStringFactory)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        services.AddDbContext<InventoryDbContext>((provider, options) =>
            options
                .UseNpgsql(connectionStringFactory(), npgsql =>
                    npgsql.MigrationsHistoryTable("__ef_migrations_history", "inventory"))
                .AddVeloraAuditInterceptor(provider));

        services.AddScoped<IInventoryRepository, InventoryRepository>();
        services.AddScoped<IVehicleReservationRepository, VehicleReservationRepository>();
        services.AddScoped<IInventoryUnitOfWork, InventoryUnitOfWork>();
        services.AddHostedService<VehicleReservationExpiryHostedService>();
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
