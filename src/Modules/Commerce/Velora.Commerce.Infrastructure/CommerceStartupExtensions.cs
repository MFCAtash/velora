using System.Net.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Payments;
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

        // MVP-1 payments: provider-neutral hosted checkout seam (ADR-007). The demo adapter is
        // refused in Production; a real PSP adapter is plugged in after the provider evaluation.
        if (configuration is not null)
        {
            services.Configure<PaymentsOptions>(configuration.GetSection(PaymentsOptions.SectionName));
        }
        else
        {
            services.Configure<PaymentsOptions>(_ => { });
        }

        services.AddHttpClient(PaymentsOptions.StripeHttpClientName, client =>
        {
            client.Timeout = TimeSpan.FromSeconds(20);
        });
        services.AddSingleton<IPaymentWebhookVerifier, HmacPaymentWebhookVerifier>();
        services.AddSingleton<IPaymentMethod>(provider =>
        {
            var settings = provider.GetRequiredService<IOptions<PaymentsOptions>>().Value;
            var environment = provider.GetService<IHostEnvironment>();
            var isProduction = environment?.IsProduction()
                ?? string.Equals(
                    provider.GetRequiredService<IConfiguration>()["ASPNETCORE_ENVIRONMENT"],
                    Environments.Production,
                    StringComparison.OrdinalIgnoreCase);
            settings.EnsureValid(isProduction);

            if (settings.NormalizedProvider == PaymentsOptions.DemoProvider)
            {
                return new DemoHostedCheckoutPaymentMethod(settings, provider.GetRequiredService<IClock>());
            }

            if (settings.NormalizedProvider == PaymentsOptions.StripeProvider)
            {
                var httpClient = provider.GetRequiredService<IHttpClientFactory>()
                    .CreateClient(PaymentsOptions.StripeHttpClientName);
                return new StripeCheckoutPaymentMethod(settings, provider.GetRequiredService<IClock>(), httpClient);
            }

            throw new InvalidOperationException(
                $"No IPaymentMethod adapter is registered for Payments:Provider '{settings.NormalizedProvider}'. "
                + "Implement and register the provider adapter before enabling it (see docs/adr/ADR-007-payments.md).");
        });
        services.AddScoped<IPaymentService, PaymentService>();
        // Resolve the payment adapter once at host start so invalid/missing production payment
        // configuration fails fast instead of surfacing on the first checkout request.
        services.AddHostedService<PaymentsStartupValidation>();
        services.AddScoped<ISellerSubmissionRepository, SellerSubmissionRepository>();
        services.AddScoped<ISellerNotificationRepository, SellerNotificationRepository>();
        services.AddSingleton<ISellerPhotoProcessor, SkiaSharpSellerPhotoProcessor>();
        services.AddSingleton<ISellerPhotoStore>(provider =>
        {
            // Resolve the backend lazily from the final configuration so integration tests and
            // hosting environments can inject Storage:SellerPhotos* overrides before first use.
            var storeConfiguration = provider.GetService<IConfiguration>() ?? new ConfigurationBuilder().Build();
            if (!SellerPhotoStorage.UsesS3(storeConfiguration))
            {
                return new LocalSellerPhotoStore(storeConfiguration);
            }

            // Fail closed on missing or invalid S3 settings: never silently fall back to local disk.
            var options = SellerPhotoS3Options.FromConfiguration(storeConfiguration);
            options.EnsureValid();
            return new S3SellerPhotoStore(SellerPhotoS3ClientFactory.Create(options), options);
        });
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
