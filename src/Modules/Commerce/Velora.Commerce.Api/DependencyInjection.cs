using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Velora.Commerce.Api.Cart;
using Velora.Commerce.Api.Listings;
using Velora.Commerce.Api.Orders;
using Velora.Commerce.Api.Payments;
using Velora.Commerce.Api.Sales;
using Velora.Commerce.Api.SellerSubmissions;
using Velora.Commerce.Application;
using Velora.Commerce.Infrastructure;

namespace Velora.Commerce.Api;

public static class DependencyInjection
{
    /// <summary>
    /// Registers Commerce. The connection string is read from
    /// <c>ConnectionStrings:Commerce</c> and falls back to the shared database.
    /// </summary>
    public static IServiceCollection AddCommerceModule(
        this IServiceCollection services,
        IConfiguration configuration,
        string? connectionString = null)
    {
        services.AddCommerceApplication();
        services.AddCommerceInfrastructure(
            () => connectionString
                ?? configuration.GetConnectionString("Commerce")
                ?? configuration.GetConnectionString("Catalog")
                ?? throw new InvalidOperationException("ConnectionStrings:Commerce is not configured."),
            configuration);
        services.AddDataProtection();
        AddCartStore(services);
        services.AddHealthChecks()
            .AddCheck<CartHealthCheck>("cart", failureStatus: Microsoft.Extensions.Diagnostics.HealthChecks.HealthStatus.Degraded, tags: ["ready", "cart"]);
        return services;
    }

    public static IEndpointRouteBuilder MapCommerceEndpoints(this IEndpointRouteBuilder app) =>
        app.MapListingEndpoints().MapPriceBookEndpoints().MapSalesEndpoints().MapOrderEndpoints().MapPaymentEndpoints()
            .MapCartEndpoints().MapSellerSubmissionEndpoints();

    private static void AddCartStore(IServiceCollection services)
    {
        // Resolve provider/connection lazily from the final IConfiguration so hosting
        // environments and tests can add configuration before the first resolution.
        services.AddSingleton<ICartSessionStore>(serviceProvider =>
        {
            var storeConfiguration = serviceProvider.GetRequiredService<IConfiguration>();
            if (!CartStorage.UsesRedis(storeConfiguration))
            {
                return new InMemoryCartSessionStore();
            }

            var options = CartRedisOptions.FromConfiguration(storeConfiguration);
            options.EnsureValid();
            var logger = serviceProvider.GetRequiredService<ILogger<RedisCartSessionStore>>();
            return new RedisCartSessionStore(
                new StackExchangeRedisCartBackend(options),
                new InMemoryCartSessionStore(),
                logger);
        });
    }
}
