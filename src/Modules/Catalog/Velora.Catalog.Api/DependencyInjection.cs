using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Api.Brands;
using Velora.Catalog.Api.Decision;
using Velora.Catalog.Api.Vehicles;
using Velora.Catalog.Application;
using Velora.Catalog.Infrastructure;

namespace Velora.Catalog.Api;

public static class DependencyInjection
{
    /// <summary>
    /// Registers the Catalog module. The connection string is read from
    /// <c>ConnectionStrings:Catalog</c> unless one is passed explicitly.
    /// </summary>
    public static IServiceCollection AddCatalogModule(
        this IServiceCollection services,
        IConfiguration configuration,
        string? connectionString = null)
    {
        services.AddCatalogApplication();
        services.AddCatalogInfrastructure(
            () => connectionString
                ?? configuration.GetConnectionString("Catalog")
                ?? throw new InvalidOperationException("ConnectionStrings:Catalog is not configured."),
            configuration);
        return services;
    }

    public static IEndpointRouteBuilder MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapBrandsEndpoints();
        app.MapVehiclesEndpoints();
        app.MapVehicleImportsEndpoints();
        app.MapVehicleSeoEndpoints();
        app.MapEngagementEndpoints();
        app.MapUserDiscoveryEndpoints();
        app.MapUserAlertsEndpoints();
        app.MapDecisionEndpoints();
        return app;
    }
}
