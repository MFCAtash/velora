using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>Two-phase vehicle CSV import endpoints (B-07): preview/diff, apply, rollback.</summary>
public static class VehicleImportsEndpoints
{
    private const string Tag = "Catalog · Vehicle Imports";

    public static IEndpointRouteBuilder MapVehicleImportsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/vehicle-imports")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPost("/", async Task<IResult> (
                IFormFile file,
                PreviewVehicleImportHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "update");

                byte[] bytes;
                await using (var stream = file.OpenReadStream())
                {
                    using var memory = new MemoryStream();
                    var buffer = new byte[81920];
                    var limit = VehicleImportService.MaxCsvBytes + 1;
                    int read;
                    while ((read = await stream.ReadAsync(buffer, cancellationToken)) > 0)
                    {
                        if (memory.Length + read > limit)
                        {
                            break;
                        }

                        await memory.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                    }

                    bytes = memory.ToArray();
                }

                var result = await handler.HandleAsync(
                    new PreviewVehicleImportCommand(bytes, file.FileName), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("PreviewVehicleImport")
            .WithSummary("Validates a vehicle CSV and returns the diff report without writing vehicles (B-07).")
            .Accepts<IFormFile>("multipart/form-data")
            .Produces<VehicleImportPreviewDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/{batchId:guid}/apply", async Task<IResult> (
                Guid batchId,
                ApplyVehicleImportHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "update");
                var result = await handler.HandleAsync(new ApplyVehicleImportCommand(batchId), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ApplyVehicleImport")
            .WithSummary("Applies a validated import batch in one transaction (B-07).")
            .Produces<VehicleImportPreviewDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapPost("/{batchId:guid}/rollback", async Task<IResult> (
                Guid batchId,
                RollbackVehicleImportHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "publish");
                var result = await handler.HandleAsync(new RollbackVehicleImportCommand(batchId), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RollbackVehicleImport")
            .WithSummary("Restores the exact pre-import vehicle state of an applied batch (B-07).")
            .Produces<VehicleImportPreviewDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status500InternalServerError);

        group.MapGet("/{batchId:guid}", async (
                Guid batchId,
                GetVehicleImportHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "read");
                var result = await handler.HandleAsync(new GetVehicleImportQuery(batchId), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("GetVehicleImport")
            .WithSummary("Returns a stored import batch report (B-07).")
            .Produces<VehicleImportPreviewDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }
}
