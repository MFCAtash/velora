using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Contracts;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Application.Sales;
using Velora.Commerce.Contracts.Events;
using Velora.Commerce.Domain.Orders;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Order reads/transitions/delivery for staff and owning customers.
/// Customer access is owner-scoped with not-found semantics (anti-IDOR,
/// no existence leak); every mutation appends a timeline entry and
/// cancellation publishes the saga compensation event in the same transaction.
/// </summary>
public sealed class OrderService(CommerceDbContext dbContext, IClock clock) : IOrderService
{
    public async Task<Result<IReadOnlyList<OrderDto>>> ListOrdersAsync(SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        var query = dbContext.Orders.AsNoTracking();
        if (scope.RestrictedToAssigned)
        {
            var candidates = scope.AssignedToLikePatterns();
            if (candidates.Length == 0) return Result.Success<IReadOnlyList<OrderDto>>([]);
            var primary = candidates[0];
            var secondary = candidates.Length > 1 ? candidates[1] : null;
            query = query.Where(o => dbContext.PurchaseRequests.Any(p =>
                p.Id == o.PurchaseRequestId
                && p.AssignedTo != null
                && (EF.Functions.ILike(p.AssignedTo, primary, "\\")
                    || (secondary != null && EF.Functions.ILike(p.AssignedTo, secondary, "\\")))));
        }

        var orders = await query
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<OrderDto>>(orders.Select(ToDto).ToList());
    }

    public async Task<Result<IReadOnlyList<OrderDto>>> ListMyOrdersAsync(Guid ownerUserId, CancellationToken cancellationToken = default)
    {
        var orders = await dbContext.Orders.AsNoTracking()
            .Where(o => o.OwnerUserId == ownerUserId)
            .OrderByDescending(o => o.CreatedAt)
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<OrderDto>>(orders.Select(ToDto).ToList());
    }

    public async Task<Result<OrderDto>> GetOrderAsync(Guid id, Guid? actorUserId, bool isStaff, SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        var order = await LoadVisibleAsync(id, actorUserId, isStaff, scope, cancellationToken);
        return order is null
            ? Result.Failure<OrderDto>(Error.NotFound("order.not_found", "The order was not found."))
            : Result.Success(ToDto(order));
    }

    public async Task<Result<IReadOnlyList<OrderTimelineItemDto>>> GetTimelineAsync(Guid id, Guid? actorUserId, bool isStaff, SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        if (await LoadVisibleAsync(id, actorUserId, isStaff, scope, cancellationToken) is null)
        {
            return Result.Failure<IReadOnlyList<OrderTimelineItemDto>>(Error.NotFound("order.not_found", "The order was not found."));
        }

        var items = await dbContext.OrderStatusHistories.AsNoTracking()
            .Where(h => h.OrderId == id)
            .OrderBy(h => h.CreatedAt)
            .ThenBy(h => h.Id)
            .ToListAsync(cancellationToken);
        return Result.Success<IReadOnlyList<OrderTimelineItemDto>>(items.Select(ToDto).ToList());
    }

    public async Task<Result<OrderDto>> TransitionAsync(Guid id, TransitionOrderInput input, string actor, SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        if (input is null || !Enum.TryParse<OrderStatus>(input.ToStatus?.Trim(), ignoreCase: true, out var to))
        {
            return Result.Failure<OrderDto>(Error.Validation("order.status_invalid", "Target status is required."));
        }

        var order = await dbContext.Orders.FirstOrDefaultAsync(o => o.Id == id, cancellationToken);
        if (order is null || !await StaffCanAccessOrderAsync(order, scope, cancellationToken))
        {
            return Result.Failure<OrderDto>(Error.NotFound("order.not_found", "The order was not found."));
        }

        var now = clock.UtcNow;
        var from = order.Status;
        var result = order.TransitionTo(to, now);
        if (result.IsFailure)
        {
            return Result.Failure<OrderDto>(result.Error);
        }

        var cleanActor = Clean(actor, 200);
        if (cleanActor.Length == 0)
        {
            return Result.Failure<OrderDto>(Error.Validation("order.actor_required", "A named actor is required."));
        }

        if (to == OrderStatus.Cancelled)
        {
            order.SetSagaStep("Cancelled", now);
            AddOutbox(new OrderCancelled
            {
                OccurredAt = now,
                OrderId = order.Id,
                OrderNumber = order.OrderNumber,
                Reason = Clean(input.Note, 500),
            });
        }

        dbContext.OrderStatusHistories.Add(OrderStatusHistory.Create(
            Guid.CreateVersion7(),
            order.Id,
            "StatusChanged",
            from.ToString(),
            to.ToString(),
            cleanActor,
            Clean(input.Note, 2000),
            now));
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(order));
    }

    public async Task<Result<OrderDeliveryDto>> UpdateDeliveryAsync(Guid id, UpdateOrderDeliveryInput input, string actor, SalesActorScope scope, CancellationToken cancellationToken = default)
    {
        if (input is null)
        {
            return Result.Failure<OrderDeliveryDto>(Error.Validation("order_delivery.required", "Request body required."));
        }

        var order = await dbContext.Orders.FirstOrDefaultAsync(o => o.Id == id, cancellationToken);
        if (order is null || !await StaffCanAccessOrderAsync(order, scope, cancellationToken))
        {
            return Result.Failure<OrderDeliveryDto>(Error.NotFound("order.not_found", "The order was not found."));
        }

        var now = clock.UtcNow;
        var delivery = await dbContext.OrderDeliveries.FirstOrDefaultAsync(d => d.OrderId == id, cancellationToken);
        if (delivery is null)
        {
            delivery = OrderDelivery.Create(Guid.CreateVersion7(), id, now);
            dbContext.OrderDeliveries.Add(delivery);
        }

        var result = delivery.Update(input.City, input.Address, input.ScheduledAt, input.Notes, actor, now);
        if (result.IsFailure)
        {
            return Result.Failure<OrderDeliveryDto>(result.Error);
        }

        dbContext.OrderStatusHistories.Add(OrderStatusHistory.Create(
            Guid.CreateVersion7(),
            order.Id,
            "DeliveryUpdated",
            order.Status.ToString(),
            order.Status.ToString(),
            Clean(actor, 200),
            string.IsNullOrWhiteSpace(delivery.City) ? "Delivery details updated." : $"Delivery updated for {delivery.City}.",
            now));
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(delivery));
    }

    private async Task<Order?> LoadVisibleAsync(Guid id, Guid? actorUserId, bool isStaff, SalesActorScope scope, CancellationToken cancellationToken)
    {
        var order = await dbContext.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == id, cancellationToken);
        if (order is null || (!isStaff && order.OwnerUserId != actorUserId))
        {
            return null;
        }

        if (isStaff && !await StaffCanAccessOrderAsync(order, scope, cancellationToken))
        {
            return null;
        }

        return order;
    }

    private async Task<bool> StaffCanAccessOrderAsync(Order order, SalesActorScope scope, CancellationToken cancellationToken)
    {
        if (!scope.RestrictedToAssigned) return true;
        var assignedTo = await dbContext.PurchaseRequests.AsNoTracking()
            .Where(p => p.Id == order.PurchaseRequestId)
            .Select(p => p.AssignedTo)
            .FirstOrDefaultAsync(cancellationToken);
        return scope.AllowsAssignment(assignedTo);
    }

    private void AddOutbox<TEvent>(TEvent integrationEvent)
        where TEvent : IntegrationEvent
    {
        dbContext.OutboxMessages.Add(new OutboxMessage
        {
            Id = integrationEvent.EventId,
            Module = "commerce",
            Type = integrationEvent.EventName,
            Payload = OutboxJson.Serialize(integrationEvent),
            OccurredAt = integrationEvent.OccurredAt,
            CorrelationId = integrationEvent.CorrelationId,
            CausationId = integrationEvent.CausationId,
        });
    }

    private static OrderDto ToDto(Order x) => new(
        x.Id,
        x.OrderNumber,
        x.QuotationId,
        x.PurchaseRequestId,
        x.OwnerUserId,
        x.VehicleId,
        x.BrandName,
        x.ModelName,
        x.ModelYear,
        x.TrimName,
        x.CustomerName,
        x.CustomerEmail,
        x.CustomerPhone,
        x.Currency,
        x.TotalAmount,
        x.QuotationReference,
        x.BankTransferReference,
        x.Status.ToString(),
        x.SagaStep,
        x.VehicleReservedAt,
        x.CreatedAt,
        x.UpdatedAt);

    private static OrderTimelineItemDto ToDto(OrderStatusHistory x) => new(
        x.Id,
        x.OrderId,
        x.Kind,
        x.FromStatus,
        x.ToStatus,
        x.Actor,
        x.Note,
        x.CreatedAt);

    private static OrderDeliveryDto ToDto(OrderDelivery x) => new(
        x.Id,
        x.OrderId,
        x.City,
        x.Address,
        x.ScheduledAt,
        x.Notes,
        x.UpdatedBy,
        x.UpdatedAt);

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }
}
