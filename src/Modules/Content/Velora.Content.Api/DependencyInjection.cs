using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Velora.Content.Api.Articles;
using Velora.Content.Infrastructure;

namespace Velora.Content.Api;

public static class DependencyInjection
{
    /// <summary>
    /// Registers the Content module (F6/6B, C2). The connection string is read from
    /// <c>ConnectionStrings:Content</c> unless one is passed explicitly.
    /// </summary>
    public static IServiceCollection AddContentModule(
        this IServiceCollection services,
        IConfiguration configuration,
        string? connectionString = null)
    {
        services.AddContentApplication();
        services.AddContentInfrastructure(
            () => connectionString
                ?? configuration.GetConnectionString("Content")
                ?? configuration.GetConnectionString("Catalog")
                ?? throw new InvalidOperationException("ConnectionStrings:Content is not configured."));
        return services;
    }

    public static IEndpointRouteBuilder MapContentEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapArticleEndpoints();
        return app;
    }
}
