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
        services.AddDbContext<CatalogDbContext>(options =>
            options.UseNpgsql(connectionString, npgsql =>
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
