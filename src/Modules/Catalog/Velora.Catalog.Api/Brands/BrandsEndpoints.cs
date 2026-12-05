using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Brands;

namespace Velora.Catalog.Api.Brands;

public static class BrandsEndpoints
{
    private const string Tag = "Catalog · Brands";

    public static IEndpointRouteBuilder MapBrandsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/brands")
            .WithTags(Tag);

        group.MapGet("/", async (
                ListBrandsHandler handler,
                int page = 1,
                int pageSize = 20,
                string? search = null,
                CancellationToken cancellationToken = default) =>
            {
                var result = await handler.HandleAsync(
                    new ListBrandsQuery(page, pageSize, search),
                    cancellationToken);
                return TypedResults.Ok(result);
            })
            .WithName("ListBrands")
            .WithSummary("Lists brands with pagination and optional name search.")
            .Produces<PagedResult<BrandDto>>();

        group.MapGet("/{id:guid}", async (
                Guid id,
                GetBrandHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetBrandQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetBrand")
            .Produces<BrandDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/", async (
                CreateBrandCommand command,
                CreateBrandHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(command, cancellationToken);
                return result.ToCreatedResult(id => $"/api/v1/catalog/brands/{id}");
            })
            .AddEndpointFilter<ValidationFilter<CreateBrandCommand>>()
            .WithName("CreateBrand")
            .Produces<Guid>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("/{id:guid}", async (
                Guid id,
                UpdateBrandCommand command,
                UpdateBrandHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(command with { Id = id }, cancellationToken);
                return result.ToHttpResult();
            })
            .AddEndpointFilter<ValidationFilter<UpdateBrandCommand>>()
            .WithName("UpdateBrand")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{id:guid}/publish", async (
                Guid id,
                PublishBrandHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new PublishBrandCommand(id), cancellationToken);
                return result.ToHttpResult();
            })
            .WithName("PublishBrand")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }
}
