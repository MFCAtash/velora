using Amazon.S3;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.BuildingBlocks.Infrastructure.Idempotency;
using Velora.Catalog.Application.Brands;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure.Search;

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
        Func<string> connectionStringFactory,
        IConfiguration? configuration = null)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        // Connection string is resolved lazily so hosting environments
        // (and tests) can add configuration before the first scope is created.
        services.AddDbContext<CatalogDbContext>((provider, options) =>
            options
                .UseNpgsql(connectionStringFactory(), npgsql =>
                    npgsql.MigrationsHistoryTable("__ef_migrations_history", "catalog"))
                .AddVeloraAuditInterceptor(provider));

        // Public visibility gate (ADR-027). Safe production default; Development overrides it.
        services.AddOptions<CatalogVisibilityOptions>();
        if (configuration is not null)
        {
            services.Configure<CatalogVisibilityOptions>(
                configuration.GetSection(CatalogVisibilityOptions.SectionName));
        }

        // Search candidate cap (ADR-005 scale envelope). Default 500; tests can lower it.
        services.AddOptions<CatalogSearchOptions>();
        if (configuration is not null)
        {
            services.Configure<CatalogSearchOptions>(
                configuration.GetSection(CatalogSearchOptions.SectionName));
        }

        services.AddScoped<IBrandRepository, BrandRepository>();
        services.AddScoped<IVehicleRepository, VehicleRepository>();
        services.AddScoped<IVehicleTaxonomyRepository, VehicleTaxonomyRepository>();
        services.AddScoped<IVehicleSpecificationRepository, VehicleSpecificationRepository>();
        services.AddScoped<IVehicleFeatureRepository, VehicleFeatureRepository>();
        services.AddScoped<IVehiclePublicationRepository, VehiclePublicationRepository>();
        services.AddScoped<IVehicleMediaRepository, VehicleMediaRepository>();
        services.AddScoped<IVehicleImportService, VehicleImportService>();
        services.AddScoped<IVehicleSearchIndexer, VehicleSearchIndexer>();
        AddMediaFileStore(services);
        services.AddSingleton<IMediaImageProcessor, SkiaSharpMediaProcessor>();
        services.AddSingleton<IMediaScanner, ClamAvMediaScanner>();
        services.AddScoped<IEngagementEventStore, EfEngagementEventStore>();
        services.AddScoped<IUserDiscoveryStore, EfUserDiscoveryStore>();
        services.AddScoped<VehicleScheduledPublishOutboxHandler>();
        services.AddScoped<IOutboxHandler>(provider => provider.GetRequiredService<VehicleScheduledPublishOutboxHandler>());
        services.AddScoped<IUnitOfWork, CatalogUnitOfWork>();
        services.AddScoped<IOutbox>(provider => new OutboxStore(
            provider.GetRequiredService<CatalogDbContext>(),
            provider.GetRequiredService<IClock>()));

        // Catalog owns the shared `infra` schema, so the durable idempotency table lives here (ADR-022).
        services.AddScoped<IIdempotencyStore, EfIdempotencyStore<CatalogDbContext>>();

        services.AddHealthChecks()
            .AddDbContextCheck<CatalogDbContext>("catalog-db", tags: ["ready", "db"]);

        // Durable outbox/inbox (ADR-017). Optional so design-time and narrow test hosts can opt out.
        if (configuration is not null)
        {
            services.AddDurableMessaging<CatalogDbContext>(configuration, connectionStringFactory);
        }

        return services;
    }

    private static void AddMediaFileStore(IServiceCollection services)
    {
        // The backend is resolved lazily from the final IConfiguration. Registration may run
        // before late-bound configuration (integration tests inject Media:* overrides this way),
        // so the provider switch cannot be decided at registration time.
        services.AddSingleton<IMediaFileStore>(serviceProvider =>
        {
            var storeConfiguration = serviceProvider.GetService<IConfiguration>();
            if (storeConfiguration is null || !MediaStorage.UsesS3(storeConfiguration))
            {
                return new LocalMediaFileStore(storeConfiguration!);
            }

            var options = S3MediaOptions.FromConfiguration(storeConfiguration);
            options.EnsureValid();
            var s3 = serviceProvider.GetRequiredService<IAmazonS3>();
            return new S3MediaFileStore(s3, options);
        });

        services.AddSingleton<IAmazonS3>(serviceProvider =>
        {
            var storeConfiguration = serviceProvider.GetRequiredService<IConfiguration>();
            if (!MediaStorage.UsesS3(storeConfiguration))
            {
                throw new InvalidOperationException(
                    "IAmazonS3 requested but Media:Provider is not S3.");
            }

            var options = S3MediaOptions.FromConfiguration(storeConfiguration);
            options.EnsureValid();
            return S3MediaClientFactory.Create(options);
        });
    }
}
