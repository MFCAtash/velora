using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>Catalog vehicle read path (P1, ADR-006). No price/listing/VIN.</summary>
public static class VehiclesEndpoints
{
    private const string Tag = "Catalog · Vehicles";

    public static IEndpointRouteBuilder MapVehiclesEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/vehicles").WithTags(Tag);

        group.MapGet("/", async (
                ListVehiclesHandler handler,
                int page = 1,
                int pageSize = 24,
                string? brand = null,
                string? search = null,
                string? bodyType = null,
                string? fuelType = null,
                string? sort = null,
                CancellationToken cancellationToken = default) =>
            {
                var result = await handler.HandleAsync(
                    new ListVehiclesQuery(page, pageSize, brand, search, bodyType, fuelType, sort),
                    cancellationToken);
                return TypedResults.Ok(result);
            })
            .WithName("ListVehicles")
            .WithSummary("Lists vehicles with pagination + brand/search/bodyType/fuelType/sort. Reference-only price; no listing.")
            .Produces<PagedResult<VehicleCardDto>>();

        app.MapGroup("/api/v1/catalog/vehicles").WithTags(Tag)
            .MapGet("/search/suggestions", async (
                ListVehicleSuggestionsHandler handler,
                string q = "",
                int limit = 8,
                CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleSuggestionsQuery(q, limit), cancellationToken)))
            .WithName("ListVehicleSuggestions")
            .WithSummary("Autocomplete suggestions (brand/model/trim/vehicle). No price/listing/VIN.")
            .Produces<IReadOnlyList<VehicleSuggestionDto>>();

        group.MapGet("/{id}", async (
                string id,
                GetVehicleHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetVehicleQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetVehicle")
            .WithSummary("Vehicle detail by vehicle_id.")
            .Produces<VehicleDetailDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/by-slug/{slug}", async (
                string slug,
                GetVehicleBySlugHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetVehicleBySlugQuery(slug), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetVehicleBySlug")
            .WithSummary("Vehicle detail by URL slug.")
            .Produces<VehicleDetailDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id}/specifications", async (
                string id,
                ListVehicleSpecificationsHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new ListVehicleSpecificationsQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("ListVehicleSpecifications")
            .WithSummary("Typed trim-year specifications with unit, source and verification state (B-02).")
            .Produces<IReadOnlyList<VehicleSpecificationDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id}/features", async (
                string id,
                ListVehicleFeaturesHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new ListVehicleFeaturesQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("ListVehicleFeatures")
            .WithSummary("Typed trim-year features (standard/option/package) with categories and provenance (B-03).")
            .Produces<IReadOnlyList<VehicleFeatureDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGroup("/api/v1/catalog/models").WithTags(Tag)
            .MapGet("/", async (
                    ListVehicleModelsHandler handler,
                    string? brand = null,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(
                    new ListVehicleModelsQuery(brand, lang), cancellationToken)))
            .WithName("ListVehicleModels")
            .WithSummary("Lists normalized models; optional brand filter and localized lang names/slugs (B-01/B-04).")
            .Produces<IReadOnlyList<VehicleModelDto>>();

        app.MapGroup("/api/v1/catalog/brands/{brandSlug}/models").WithTags(Tag)
            .MapGet("/", async (
                    string brandSlug,
                    ListBrandModelsHandler handler,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                {
                    var result = await handler.HandleAsync(new ListBrandModelsQuery(brandSlug, lang), cancellationToken);
                    return result.ToHttpResult(TypedResults.Ok);
                })
            .WithName("ListBrandModels")
            .WithSummary("Lists models of one brand; 404 when the brand does not exist.")
            .Produces<IReadOnlyList<VehicleModelDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        app.MapGroup("/api/v1/catalog/trims").WithTags(Tag)
            .MapGet("/", async (
                    ListVehicleTrimsHandler handler,
                    string? brand = null,
                    string? model = null,
                    int? year = null,
                    string? lang = null,
                    CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(
                    new ListVehicleTrimsQuery(brand, model, year, lang), cancellationToken)))
            .WithName("ListVehicleTrims")
            .WithSummary("Lists trim-year rows; optional brand/model/year filters and localized lang names/slugs.")
            .Produces<IReadOnlyList<VehicleTrimDto>>();

        app.MapGroup("/api/v1/catalog/facets").WithTags(Tag)
            .MapGet("/", async (ListVehicleFacetsHandler handler, CancellationToken cancellationToken) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleFacetsQuery(), cancellationToken)))
            .WithName("ListVehicleFacets")
            .Produces<VehicleFacetsDto>();

        return app;
    }
}
