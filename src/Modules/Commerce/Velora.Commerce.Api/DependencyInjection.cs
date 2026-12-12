using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.Commerce.Api.Cart;
using Velora.Commerce.Api.Listings;
using Velora.Commerce.Api.Orders;
using Velora.Commerce.Api.Sales;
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
        services.AddSingleton<CartSessionStore>();
        return services;
    }

    public static IEndpointRouteBuilder MapCommerceEndpoints(this IEndpointRouteBuilder app) =>
        app.MapListingEndpoints().MapPriceBookEndpoints().MapSalesEndpoints().MapOrderEndpoints().MapCartEndpoints();
}
