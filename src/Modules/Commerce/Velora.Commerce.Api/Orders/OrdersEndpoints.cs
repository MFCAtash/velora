using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Sales;

namespace Velora.Commerce.Api.Orders;

/// <summary>
/// Phase B orders: created by the finance-confirmation saga (never directly),
/// then driven by staff through the allowed status transitions. Customer reads
/// are owner-scoped (anti-IDOR, 404 semantics); mutations append timeline entries.
/// </summary>
public static class OrdersEndpoints
{
    public static IEndpointRouteBuilder MapOrderEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/sales/orders")
            .WithTags("Commerce - Orders")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on unsafe verbs

        group.MapGet("", async (
                IOrderService orders,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                // Resource-specific staff read: Order:read is granted to SalesAgent/SalesManager/
                // Support/Admin; Customer's grant is owner-scoped and fails without an owner id.
                authorization.RequireAccess("Order", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await orders.ListOrdersAsync(scope, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListOrders")
            .Produces<IReadOnlyList<OrderDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("{id:guid}", async (
                Guid id,
                IOrderService orders,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Order", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await orders.GetOrderAsync(id, currentUser.UserId, isStaff, scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("GetOrder")
            .Produces<OrderDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("{id:guid}/timeline", async (
                Guid id,
                IOrderService orders,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Order", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await orders.GetTimelineAsync(id, currentUser.UserId, isStaff, scope, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("GetOrderTimeline")
            .Produces<IReadOnlyList<OrderTimelineItemDto>>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("{id:guid}/transitions", async (
                Guid id,
                TransitionOrderInput input,
                IOrderService orders,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Order", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await orders.TransitionAsync(id, input, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("TransitionOrder")
            .Produces<OrderDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPut("{id:guid}/delivery", async (
                Guid id,
                UpdateOrderDeliveryInput input,
                IOrderService orders,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Order", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await orders.UpdateDeliveryAsync(id, input, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("UpdateOrderDelivery")
            .Produces<OrderDeliveryDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        var me = app.MapGroup("/api/v1/commerce/sales/me")
            .WithTags("Commerce - Orders")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        me.MapGet("/orders", async (
                IOrderService orders,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } userId) return Unauthorized();
                var result = await orders.ListMyOrdersAsync(userId, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListMyOrders")
            .Produces<IReadOnlyList<OrderDto>>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        return app;
    }

    private static SalesActorScope Scope(IResourceAuthorization authorization, ICurrentUser currentUser, bool leadOrOrderRead)
    {
        var unrestricted = authorization.IsInRole("Admin")
            || authorization.IsInRole("SalesManager")
            || (leadOrOrderRead && authorization.IsInRole("Support"));
        return new SalesActorScope(currentUser.UserId, currentUser.Email, RestrictedToAssigned: !unrestricted);
    }

    private static ProblemHttpResult Unauthorized() =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status401Unauthorized,
            "auth.required",
            "An authenticated caller is required.",
            exposeInternalDetail: false));

    private static string Actor(ICurrentUser currentUser) =>
        !string.IsNullOrWhiteSpace(currentUser.Email)
            ? currentUser.Email
            : currentUser.UserId?.ToString() ?? "staff";
}
