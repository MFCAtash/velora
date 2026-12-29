using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Pricing;
using Velora.Commerce.Application.Sales;
using Velora.Commerce.Application.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

public static class CommerceStartupExtensions
{
    /// <summary>
    /// Applies pending Commerce migrations and imports the file-only listings.
    /// Development/demo only; production runs migrations as a deploy step.
    /// </summary>
    public static async Task InitializeCommerceAsync(
        this IServiceProvider services,
        bool applyMigrations,
        IConfiguration configuration,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        if (applyMigrations)
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
        }

        await CommerceSeeder.SeedAsync(dbContext, clock, configuration, cancellationToken);
    }
}

public static class DependencyInjection
{
    public static IServiceCollection AddCommerceInfrastructure(
        this IServiceCollection services,
        Func<string> connectionStringFactory,
        IConfiguration? configuration = null)
    {
        ArgumentNullException.ThrowIfNull(connectionStringFactory);

        services.AddDbContext<CommerceDbContext>((provider, options) =>
            options
                .UseNpgsql(connectionStringFactory(), npgsql =>
                    npgsql.MigrationsHistoryTable("__ef_migrations_history", "commerce"))
                .AddVeloraAuditInterceptor(provider));

        services.AddScoped<IListingRepository, ListingRepository>();
        services.AddScoped<IPriceBookRepository, PriceBookRepository>();
        services.AddScoped<ICommerceUnitOfWork, CommerceUnitOfWork>();
        services.AddScoped<ISalesService, SalesService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IOrderSagaService, OrderSagaService>();
        services.AddScoped<ISellerSubmissionRepository, SellerSubmissionRepository>();
        services.AddSingleton<ISellerPhotoProcessor, SkiaSharpSellerPhotoProcessor>();
        services.AddSingleton<ISellerPhotoStore>(provider =>
            new LocalSellerPhotoStore(provider.GetService<IConfiguration>() ?? new ConfigurationBuilder().Build()));
        services.AddSingleton<IDatabaseApplyPolicy, DatabaseApplyPolicy>();

        services.AddHealthChecks()
            .AddDbContextCheck<CommerceDbContext>("commerce-db", tags: ["ready", "db"]);

        services.AddHostedService<SalesExpiryHostedService>();
        services.AddHostedService<SellerPhotoCleanupHostedService>();

        // The Commerce outbox relay is intentionally not registered here: the
        // building block registers a single relay source, and Catalog already
        // owns it. Commerce rows are written durably and relayed by the future
        // dedicated worker (see docs/operations/runbooks/veloxia-30-data.md).
        _ = configuration;

        return services;
    }
}
