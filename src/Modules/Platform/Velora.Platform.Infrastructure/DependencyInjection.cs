using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.Platform.Application.FeatureFlags;

namespace Velora.Platform.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddPlatformApplication(this IServiceCollection services)
    {
        services.AddScoped<GetPublicFeatureFlagsHandler>();
        services.AddScoped<ListFeatureFlagsHandler>();
        services.AddScoped<GetFeatureFlagHandler>();
        services.AddScoped<UpdateFeatureFlagHandler>();
        return services;
    }

    public static IServiceCollection AddPlatformInfrastructure(
        this IServiceCollection services,
        Func<string> connectionStringFactory)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        services.AddDbContext<PlatformDbContext>((provider, options) =>
            options
                .UseNpgsql(connectionStringFactory(), npgsql =>
                    npgsql.MigrationsHistoryTable("__ef_migrations_history", "platform"))
                .AddVeloraAuditInterceptor(provider));

        services.AddScoped<IFeatureFlagRepository, FeatureFlagRepository>();
        services.AddScoped<IPlatformUnitOfWork, PlatformUnitOfWork>();

        services.AddHealthChecks().AddDbContextCheck<PlatformDbContext>("platform-db", tags: ["ready", "db"]);
        return services;
    }

    public static IServiceCollection AddPlatformModule(
        this IServiceCollection services,
        IConfiguration configuration,
        string? connectionString = null)
    {
        services.AddPlatformApplication();
        services.AddPlatformInfrastructure(
            () => connectionString
                ?? configuration.GetConnectionString("Platform")
                ?? configuration.GetConnectionString("Catalog")
                ?? throw new InvalidOperationException("ConnectionStrings:Platform is not configured."));
        return services;
    }
}
