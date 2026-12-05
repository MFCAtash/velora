using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Catalog.Application.Brands;

namespace Velora.Catalog.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddCatalogInfrastructure(
        this IServiceCollection services,
        string connectionString)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(connectionString);
        return services.AddCatalogInfrastructure(() => connectionString);
    }

    public static IServiceCollection AddCatalogInfrastructure(
        this IServiceCollection services,
        Func<string> connectionStringFactory)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        // Connection string is resolved lazily so hosting environments
        // (and tests) can add configuration before the first scope is created.
        services.AddDbContext<CatalogDbContext>((provider, options) =>
            options.UseNpgsql(connectionStringFactory(), npgsql =>
                npgsql.MigrationsHistoryTable("__ef_migrations_history", "catalog")));

        services.AddScoped<IBrandRepository, BrandRepository>();
        services.AddScoped<IUnitOfWork, CatalogUnitOfWork>();
        services.AddScoped<IOutbox>(provider => new OutboxStore(
            provider.GetRequiredService<CatalogDbContext>(),
            provider.GetRequiredService<IClock>()));
        services.AddHealthChecks().AddDbContextCheck<CatalogDbContext>("catalog-db");
        return services;
    }
}
