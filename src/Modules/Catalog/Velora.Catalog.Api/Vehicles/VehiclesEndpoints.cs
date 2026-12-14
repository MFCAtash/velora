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

        app.MapGroup("/api/v1/catalog/models").WithTags(Tag)
            .MapGet("/", async (ListVehicleModelsHandler handler, CancellationToken cancellationToken) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleModelsQuery(), cancellationToken)))
            .WithName("ListVehicleModels")
            .Produces<IReadOnlyList<VehicleModelDto>>();

        app.MapGroup("/api/v1/catalog/trims").WithTags(Tag)
            .MapGet("/", async (ListVehicleTrimsHandler handler, CancellationToken cancellationToken) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleTrimsQuery(), cancellationToken)))
            .WithName("ListVehicleTrims")
            .Produces<IReadOnlyList<VehicleTrimDto>>();

        app.MapGroup("/api/v1/catalog/facets").WithTags(Tag)
            .MapGet("/", async (ListVehicleFacetsHandler handler, CancellationToken cancellationToken) =>
                TypedResults.Ok(await handler.HandleAsync(new ListVehicleFacetsQuery(), cancellationToken)))
            .WithName("ListVehicleFacets")
            .Produces<VehicleFacetsDto>();

        return app;
    }
}
