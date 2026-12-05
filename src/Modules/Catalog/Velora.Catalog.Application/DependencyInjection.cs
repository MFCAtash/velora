using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Brands;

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

        services.AddValidatorsFromAssemblyContaining<CreateBrandValidator>(ServiceLifetime.Scoped);
        return services;
    }
}
