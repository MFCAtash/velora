using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Brands;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddCatalogApplication(this IServiceCollection services)
    {
        services.AddScoped<CreateBrandHandler>();
        services.AddScoped<UpdateBrandHandler>();
        services.AddScoped<PublishBrandHandler>();
        services.AddScoped<GetBrandHandler>();
        services.AddScoped<ListBrandsHandler>();

        services.AddScoped<ListVehiclesHandler>();
        services.AddScoped<GetVehicleHandler>();
        services.AddScoped<GetVehicleBySlugHandler>();
        services.AddScoped<ListVehicleModelsHandler>();
        services.AddScoped<ListVehicleTrimsHandler>();
        services.AddScoped<ListVehicleFacetsHandler>();
        services.AddScoped<ListVehicleSuggestionsHandler>();
        services.AddScoped<RecordEngagementHandler>();
        services.AddScoped<GetEngagementSummaryHandler>();

        services.AddValidatorsFromAssemblyContaining<CreateBrandValidator>(ServiceLifetime.Scoped);
        return services;
    }
}
