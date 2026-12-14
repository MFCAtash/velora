using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Brands;

namespace Velora.Catalog.Api.Brands;

public static class BrandsEndpoints
{
    private const string Tag = "Catalog · Brands";

    public static IEndpointRouteBuilder MapBrandsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/brands")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on unsafe verbs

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

        group.MapPost("/", async Task<IResult> (
                CreateBrandCommand command,
                CreateBrandHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "create");
                var result = await handler.HandleAsync(command, cancellationToken);
                return result.ToCreatedResult(id => $"/api/v1/catalog/brands/{id}");
            })
            .AddEndpointFilter<ValidationFilter<CreateBrandCommand>>()
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CreateBrand")
            .Produces<Guid>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("/{id:guid}", async Task<IResult> (
                Guid id,
                UpdateBrandCommand command,
                UpdateBrandHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "update");
                var result = await handler.HandleAsync(command with { Id = id }, cancellationToken);
                return result.ToHttpResult();
            })
            .AddEndpointFilter<ValidationFilter<UpdateBrandCommand>>()
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("UpdateBrand")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/{id:guid}/publish", async Task<IResult> (
                Guid id,
                PublishBrandHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "publish");
                var result = await handler.HandleAsync(new PublishBrandCommand(id), cancellationToken);
                return result.ToHttpResult();
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("PublishBrand")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }
}
