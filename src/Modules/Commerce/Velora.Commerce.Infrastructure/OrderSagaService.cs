using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Contracts;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Application.Sales;
using Velora.Commerce.Contracts.Events;
using Velora.Commerce.Domain.Orders;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Order saga (ADR-015 choreography): finance confirmation creates the order,
/// allocates its VEL-year number, seeds the timeline and requests the vehicle
/// reservation; inventory outcomes are recorded back as timeline milestones.
/// Every step is business-idempotent (exists/state checks + unique indexes),
/// so outbox redelivery after a transient failure re-runs safely instead of
/// relying on inbox-first dedupe, which would swallow the retry.
/// </summary>
public sealed class OrderSagaService(CommerceDbContext dbContext, IClock clock) : IOrderSagaService
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task HandleFinanceConfirmedAsync(Guid quotationId, CancellationToken cancellationToken = default)
    {
        if (await dbContext.Orders.AsNoTracking().AnyAsync(o => o.QuotationId == quotationId, cancellationToken))
        {
            return;
        }

        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(q => q.Id == quotationId, cancellationToken)
            ?? throw new InvalidOperationException($"Quotation {quotationId} not found for the order saga.");
        if (quotation.FinanceConfirmedAt is null)
        {
            throw new InvalidOperationException($"Quotation {quotationId} has no finance confirmation yet.");
        }

        var purchaseRequest = await dbContext.PurchaseRequests.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == quotation.PurchaseRequestId, cancellationToken)
            ?? throw new InvalidOperationException($"Purchase request {quotation.PurchaseRequestId} not found for the order saga.");

        var snapshot = JsonSerializer.Deserialize<QuotationSnapshot>(quotation.SnapshotJson, SerializerOptions)
            ?? throw new InvalidOperationException($"Quotation {quotationId} snapshot is unreadable.");

        var now = clock.UtcNow;
        var counter = await dbContext.OrderNumberCounters.FirstOrDefaultAsync(c => c.Year == now.Year, cancellationToken);
        if (counter is null)
        {
            counter = OrderNumberCounter.Create(now.Year);
            dbContext.OrderNumberCounters.Add(counter);
        }

        var orderNumber = OrderNumberCounter.Format(now.Year, counter.Take());
        var order = Order.Create(
            Guid.CreateVersion7(),
            orderNumber,
            quotation.Id,
            purchaseRequest.Id,
            purchaseRequest.OwnerUserId,
            snapshot.VehicleId,
            snapshot.BrandName,
            snapshot.ModelName,
            snapshot.ModelYear,
            snapshot.TrimName,
            purchaseRequest.CustomerName,
            purchaseRequest.CustomerEmail,
            purchaseRequest.CustomerPhone,
            snapshot.Currency,
            snapshot.Total,
            quotation.Reference,
            quotation.BankTransferReference,
            now);

        dbContext.Orders.Add(order);
        dbContext.OrderDeliveries.Add(OrderDelivery.Create(Guid.CreateVersion7(), order.Id, now));
        dbContext.OrderStatusHistories.Add(OrderStatusHistory.Create(
            Guid.CreateVersion7(),
            order.Id,
            "Created",
            null,
            OrderStatus.Confirmed.ToString(),
            "saga:finance-confirmed",
            $"Order {orderNumber} created from quotation {quotation.Reference}.",
            now));
        AddOutbox(new OrderConfirmed
        {
            OccurredAt = now,
            OrderId = order.Id,
            OrderNumber = orderNumber,
            VehicleId = order.VehicleId,
            QuotationId = quotation.Id,
            PurchaseRequestId = purchaseRequest.Id,
        });

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is DbUpdateConcurrencyException or DbUpdateException)
        {
            // Lost an allocation/creation race. If the winner committed, this
            // delivery is a duplicate and succeeds; otherwise the processor
            // retries the message with backoff.
            dbContext.ChangeTracker.Clear();
            if (await dbContext.Orders.AsNoTracking().AnyAsync(o => o.QuotationId == quotationId, cancellationToken))
            {
                return;
            }

            throw;
        }
    }

    public async Task HandleVehicleReservationCreatedAsync(Guid orderId, CancellationToken cancellationToken = default)
    {
        var order = await LoadOrderAsync(orderId, cancellationToken);
        if (order.Status is OrderStatus.Cancelled or OrderStatus.Refunded || order.SagaStep != "AwaitingReservation")
        {
            return;
        }

        var now = clock.UtcNow;
        order.MarkVehicleReserved(now);
        AddHistory(order, "VehicleReserved", order.Status.ToString(), order.Status.ToString(), "saga:inventory", $"Vehicle {order.VehicleId} reserved.", now);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task HandleVehicleReservationFailedAsync(Guid orderId, string? reason, CancellationToken cancellationToken = default)
    {
        var order = await LoadOrderAsync(orderId, cancellationToken);
        if (order.Status == OrderStatus.Cancelled || order.SagaStep == "Reserved")
        {
            return;
        }

        var now = clock.UtcNow;
        var cleanReason = string.IsNullOrWhiteSpace(reason) ? "vehicle_already_reserved" : reason.Trim();
        if (order.Status != OrderStatus.Confirmed)
        {
            // Reservation raced with staff progress: record for manual review
            // instead of cancelling an order already in flight.
            AddHistory(order, "VehicleReservationFailed", order.Status.ToString(), order.Status.ToString(), "saga:inventory", $"Reservation failed ({cleanReason}) but the order already reached {order.Status}; manual review required.", now);
            await dbContext.SaveChangesAsync(cancellationToken);
            return;
        }

        var from = order.Status;
        var transition = order.TransitionTo(OrderStatus.Cancelled, now);
        if (transition.IsFailure)
        {
            throw new InvalidOperationException($"Saga cannot cancel order {orderId}: {transition.Error.Message}");
        }

        order.SetSagaStep("Cancelled", now);
        AddHistory(order, "VehicleReservationFailed", from.ToString(), OrderStatus.Cancelled.ToString(), "saga:inventory", $"Reservation failed ({cleanReason}); order cancelled. Finance refund is handled manually outside the system.", now);
        AddOutbox(new OrderCancelled
        {
            OccurredAt = now,
            OrderId = order.Id,
            OrderNumber = order.OrderNumber,
            Reason = cleanReason,
        });
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task HandleVehicleReservationExpiredAsync(Guid orderId, CancellationToken cancellationToken = default)
    {
        var order = await LoadOrderAsync(orderId, cancellationToken);
        if (order.SagaStep != "Reserved")
        {
            return;
        }

        var now = clock.UtcNow;
        order.SetSagaStep("ReservationExpired", now);
        AddHistory(order, "VehicleReservationExpired", order.Status.ToString(), order.Status.ToString(), "saga:inventory", $"Vehicle reservation for {order.VehicleId} expired; staff decision required.", now);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private async Task<Order> LoadOrderAsync(Guid orderId, CancellationToken cancellationToken)
    {
        return await dbContext.Orders.FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken)
            ?? throw new InvalidOperationException($"Order {orderId} not found for the saga.");
    }

    private void AddHistory(Order order, string kind, string? fromStatus, string? toStatus, string actor, string? note, DateTimeOffset now)
    {
        dbContext.OrderStatusHistories.Add(OrderStatusHistory.Create(
            Guid.CreateVersion7(),
            order.Id,
            kind,
            fromStatus,
            toStatus,
            actor,
            note,
            now));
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
}
