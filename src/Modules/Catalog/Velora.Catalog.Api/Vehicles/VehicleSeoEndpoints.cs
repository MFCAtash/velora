using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Velora.BuildingBlocks.Api;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>SEO read endpoints (B-08): cacheable sitemap and per-vehicle JSON-LD/hreflang data.</summary>
public static class VehicleSeoEndpoints
{
    private const string Tag = "Catalog · SEO";
    private const string CacheControlValue = "public, max-age=300";

    public static IEndpointRouteBuilder MapVehicleSeoEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGroup("/api/v1/catalog").WithTags(Tag)
            .MapGet("/seo/sitemap.xml", async (
                    HttpContext httpContext,
                    IConfiguration configuration,
                    GetCatalogSitemapHandler handler,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                {
                    httpContext.Response.Headers.CacheControl = CacheControlValue;
                    var xml = await handler.HandleAsync(
                        new GetCatalogSitemapQuery(lang, BaseUrl(httpContext, configuration)), cancellationToken);
                    return Results.Content(xml, "text/xml; charset=utf-8");
                })
            .WithName("GetCatalogSitemap")
            .WithSummary("XML sitemap of existing public routes with hreflang alternates (B-08).")
            .ExcludeFromDescription();

        app.MapGroup("/api/v1/catalog/vehicles").WithTags(Tag)
            .MapGet("/{id}/seo", async (
                    string id,
                    HttpContext httpContext,
                    IConfiguration configuration,
                    GetVehicleSeoHandler handler,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                {
                    httpContext.Response.Headers.CacheControl = CacheControlValue;
                    var result = await handler.HandleAsync(
                        new GetVehicleSeoQuery(id, lang, BaseUrl(httpContext, configuration)), cancellationToken);
                    return result.ToHttpResult(TypedResults.Ok);
                })
            .WithName("GetVehicleSeo")
            .WithSummary("Vehicle JSON-LD, breadcrumbs and hreflang alternates; no price or VIN (B-08).")
            .Produces<VehicleSeoDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    private static string BaseUrl(HttpContext httpContext, IConfiguration configuration)
    {
        var configured = configuration["Seo:BaseUrl"];
        return string.IsNullOrWhiteSpace(configured)
            ? $"{httpContext.Request.Scheme}://{httpContext.Request.Host}"
            : configured;
    }
}
