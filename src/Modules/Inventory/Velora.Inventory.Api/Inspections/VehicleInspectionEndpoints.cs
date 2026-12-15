using System.Globalization;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Inventory.Application.Inspections;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Api.Inspections;

/// <summary>
/// Vehicle inspection read/write path (unit 4). Read is public and cacheable like the catalog read
/// endpoints; write replaces the one current report per vehicle and requires the Inventory manager.
/// </summary>
public static class VehicleInspectionEndpoints
{
    private const string Tag = "Inventory · Inspections";
    private const string CacheControlValue = "public, max-age=60";

    public static IEndpointRouteBuilder MapVehicleInspectionEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/inventory/vehicles")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on unsafe verbs

        group.MapGet("/{vehicleId}/inspection", async (
                string vehicleId,
                HttpContext httpContext,
                GetVehicleInspectionHandler handler,
                CancellationToken cancellationToken) =>
            {
                var result = await handler.HandleAsync(new GetVehicleInspectionQuery(vehicleId), cancellationToken);
                if (result.IsSuccess)
                {
                    httpContext.Response.Headers.CacheControl = CacheControlValue;
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .WithName("GetVehicleInspection")
            .WithSummary("Current condition report for a vehicle; 404 when no inspection is recorded (unit 4).")
            .Produces<VehicleInspectionDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/{vehicleId}/inspection", async Task<IResult> (
                string vehicleId,
                RecordVehicleInspectionRequest request,
                RecordVehicleInspectionHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Inspection", "record");

                if (!DateOnly.TryParseExact(
                        request.InspectedOn,
                        "yyyy-MM-dd",
                        CultureInfo.InvariantCulture,
                        DateTimeStyles.None,
                        out var inspectedOn))
                {
                    return ApiResultExtensions.Problem(Error.Validation(
                        "inspection.inspected_on.invalid",
                        "InspectedOn must be an ISO date (yyyy-MM-dd)."));
                }

                var source = request.Items ?? [];
                var items = new List<InspectionItemInput>(source.Count);
                foreach (var item in source)
                {
                    if (item is null || !TryParseStatus(item.Status, out var status))
                    {
                        return ApiResultExtensions.Problem(Error.Validation(
                            "inspection.item.status.invalid",
                            $"'{item?.Status}' is not a valid inspection item status."));
                    }

                    items.Add(new InspectionItemInput(item.Code, status, item.Detail));
                }

                var result = await handler.HandleAsync(
                    new RecordVehicleInspectionCommand(
                        vehicleId,
                        request.Score,
                        request.InspectorName,
                        inspectedOn,
                        request.Note,
                        items),
                    cancellationToken);

                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RecordVehicleInspection")
            .WithSummary("Records or replaces the current condition report for a vehicle (unit 4).")
            .Produces<VehicleInspectionDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        return app;
    }

    /// <summary>
    /// Accepts only the three documented status names (case-insensitive). Numeric strings are
    /// rejected on purpose: <c>Enum.TryParse</c> would silently map "1" to <c>Watch</c>.
    /// </summary>
    private static bool TryParseStatus(string? value, out InspectionItemStatus status)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case "ok":
                status = InspectionItemStatus.Ok;
                return true;
            case "watch":
                status = InspectionItemStatus.Watch;
                return true;
            case "attention":
                status = InspectionItemStatus.Attention;
                return true;
            default:
                status = default;
                return false;
        }
    }
}

/// <summary>Request body for recording an inspection. Values are validated in the domain.</summary>
public sealed record RecordVehicleInspectionRequest(
    int? Score,
    string? InspectorName,
    string? InspectedOn,
    string? Note,
    IReadOnlyList<RecordInspectionItemRequest>? Items);

public sealed record RecordInspectionItemRequest(string? Code, string? Status, string? Detail);
