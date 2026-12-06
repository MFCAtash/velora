using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.Pricing;

namespace Velora.Commerce.Api.Listings;

public static class ListingsEndpoints
{
    private const string Tag = "Commerce — Listings";

    public static IEndpointRouteBuilder MapListingEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/listings").WithTags(Tag);

        group.MapGet("/", async (
                ListListingsHandler handler,
                int page = 1,
                int pageSize = 20,
                string? status = null,
                string? vehicleId = null,
                CancellationToken cancellationToken = default) =>
            {
                var result = await handler.HandleAsync(
                    new ListListingsQuery(page, pageSize, status, vehicleId),
                    cancellationToken);
                return TypedResults.Ok(result);
            })
            .WithName("ListListings")
            .WithSummary("Lists sale listings with status/vehicle filters.")
            .Produces<PagedResult<ListingDto>>();

        group.MapGet("/{id:guid}", async (
                Guid id,
                GetListingHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetListingQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetListing")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/by-vehicle/{vehicleId}", async (
                string vehicleId,
                GetListingHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetListingByVehicleQuery(vehicleId), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetListingByVehicle")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/price", async (
                Guid id,
                SetListingPriceCommand command,
                SetListingPriceHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(command with { ListingId = id }, cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .AddEndpointFilter<ValidationFilter<SetListingPriceCommand>>()
            .WithName("SetListingPrice")
            .Produces<ListingDto>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/approve", async (
                Guid id,
                ApproveListingCommand command,
                ApproveListingHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(
                    command with { ListingId = id },
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .AddEndpointFilter<ValidationFilter<ApproveListingCommand>>()
            .WithName("ApproveListing")
            .Produces<ListingDto>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/publish", async (
                Guid id,
                PublishListingHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new PublishListingCommand(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("PublishListing")
            .Produces<ListingDto>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }
}

public static class PriceBookEndpoints
{
    private const string Tag = "Commerce — Price book";

    public static IEndpointRouteBuilder MapPriceBookEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/commerce/price-book", async (
                ListPriceBookHandler handler,
                string? vehicleId = null,
                int take = 50,
                CancellationToken cancellationToken = default) =>
            {
                var result = await handler.HandleAsync(new ListPriceBookQuery(vehicleId, take), cancellationToken);
                return TypedResults.Ok(result);
            })
            .WithTags(Tag)
            .WithName("ListPriceBook")
            .WithSummary("Append-only price history (owned by Pricing, not Catalog).")
            .Produces<IReadOnlyList<PriceBookEntryDto>>();

        return app;
    }
}
