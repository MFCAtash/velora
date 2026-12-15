using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Inventory.Api.Inspections;
using Velora.Inventory.Application;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Api;

public static class DependencyInjection
{
    public static IEndpointRouteBuilder MapInventoryEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/inventory")
            .WithTags("Inventory")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on unsafe verbs

        group.MapPost("/reservations", async Task<IResult> (
                ReserveStockRequest request,
                ReserveStockHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                // Reservations are inventory operations until the order/payment flow (P3) adds a
                // customer-owned reservation id; only InventoryManager/Admin hold Reservation:create.
                authorization.RequireAccess("Reservation", "create");

                var result = await handler.HandleAsync(
                    new ReserveStockCommand(
                        request.StockItemId,
                        request.VehicleId ?? string.Empty,
                        Enum.TryParse<ReservationKind>(request.Kind, true, out var kind) ? kind : ReservationKind.Soft,
                        request.IdempotencyKey ?? string.Empty,
                        request.TtlSeconds > 0 ? TimeSpan.FromSeconds(request.TtlSeconds) : TimeSpan.FromMinutes(15)),
                    cancellationToken);

                return result.ToCreatedResult(dto => $"/api/v1/inventory/reservations/{dto.Id}");
            })
            .RequireAuthorization()
            .WithName("ReserveStock")
            .WithSummary("Reserve a stock unit. Requires Idempotency-Key. Concurrency-safe; 409 on race/insufficient stock.")
            .Produces<ReservationDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        app.MapVehicleInspectionEndpoints();

        return app;
    }
}

public sealed record ReserveStockRequest(
    Guid StockItemId,
    string? VehicleId,
    string? Kind,
    string? IdempotencyKey,
    int TtlSeconds);
