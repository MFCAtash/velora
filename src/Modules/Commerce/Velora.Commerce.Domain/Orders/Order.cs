using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Orders;

/// <summary>
/// Order lifecycle after finance confirmation (state-machines §20.1):
/// Confirmed -> Preparation -> Logistics -> Delivered -> Completed,
/// exits Cancelled (before delivery) and Refunded (manual, post-payment).
/// </summary>
public enum OrderStatus
{
    Confirmed,
    Preparation,
    Logistics,
    Delivered,
    Completed,
    Cancelled,
    Refunded,
}

/// <summary>Allowed order transitions. Terminal states never reopen.</summary>
public static class OrderStates
{
    public static bool CanTransition(OrderStatus from, OrderStatus to) => from switch
    {
        OrderStatus.Confirmed => to is OrderStatus.Preparation or OrderStatus.Cancelled,
        OrderStatus.Preparation => to is OrderStatus.Logistics or OrderStatus.Cancelled,
        OrderStatus.Logistics => to is OrderStatus.Delivered or OrderStatus.Cancelled,
        OrderStatus.Delivered => to is OrderStatus.Completed or OrderStatus.Refunded,
        OrderStatus.Completed => to is OrderStatus.Refunded,
        _ => false,
    };
}

/// <summary>
/// A confirmed order created by the finance-confirmation saga from an immutable
/// quotation snapshot. Prices are copied at creation and never change afterwards.
/// One order exists per quotation (unique index); the order number comes from the
/// per-year counter table (never COUNT(*), which races).
/// </summary>
public sealed class Order : AggregateRoot<Guid>, IAuditable
{
    public const int MaxVehicleIdLength = 200;
    public const int MaxCustomerNameLength = 120;
    public const int MaxCustomerEmailLength = 320;
    public const int MaxCustomerPhoneLength = 32;

    private Order()
    {
    }

    public string OrderNumber { get; private set; } = string.Empty;

    public Guid QuotationId { get; private set; }

    public Guid PurchaseRequestId { get; private set; }

    public Guid? OwnerUserId { get; private set; }

    public string VehicleId { get; private set; } = string.Empty;

    public string BrandName { get; private set; } = string.Empty;

    public string ModelName { get; private set; } = string.Empty;

    public int ModelYear { get; private set; }

    public string TrimName { get; private set; } = string.Empty;

    public string CustomerName { get; private set; } = string.Empty;

    public string CustomerEmail { get; private set; } = string.Empty;

    public string CustomerPhone { get; private set; } = string.Empty;

    public string Currency { get; private set; } = string.Empty;

    public decimal TotalAmount { get; private set; }

    public string QuotationReference { get; private set; } = string.Empty;

    public string? BankTransferReference { get; private set; }

    public OrderStatus Status { get; private set; }

    /// <summary>Saga progress (AwaitingReservation / Reserved / ReservationExpired / Cancelled).</summary>
    public string SagaStep { get; private set; } = string.Empty;

    public DateTimeOffset? VehicleReservedAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Order Create(
        Guid id,
        string orderNumber,
        Guid quotationId,
        Guid purchaseRequestId,
        Guid? ownerUserId,
        string vehicleId,
        string brandName,
        string modelName,
        int modelYear,
        string trimName,
        string customerName,
        string customerEmail,
        string customerPhone,
        string currency,
        decimal totalAmount,
        string quotationReference,
        string? bankTransferReference,
        DateTimeOffset now)
    {
        return new Order
        {
            Id = id,
            OrderNumber = orderNumber.Trim(),
            QuotationId = quotationId,
            PurchaseRequestId = purchaseRequestId,
            OwnerUserId = ownerUserId,
            VehicleId = Clean(vehicleId, MaxVehicleIdLength),
            BrandName = Clean(brandName, 200),
            ModelName = Clean(modelName, 200),
            ModelYear = modelYear,
            TrimName = Clean(trimName, 200),
            CustomerName = Clean(customerName, MaxCustomerNameLength),
            CustomerEmail = Clean(customerEmail, MaxCustomerEmailLength),
            CustomerPhone = Clean(customerPhone, MaxCustomerPhoneLength),
            Currency = Clean(currency, 3).ToUpperInvariant(),
            TotalAmount = totalAmount,
            QuotationReference = Clean(quotationReference, 60),
            BankTransferReference = BlankToNull(Clean(bankTransferReference, 200)),
            Status = OrderStatus.Confirmed,
            SagaStep = "AwaitingReservation",
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    public Result TransitionTo(OrderStatus to, DateTimeOffset now)
    {
        if (!OrderStates.CanTransition(Status, to))
        {
            return Result.Failure(Error.Conflict("order.transition_invalid", $"Cannot move from {Status} to {to}."));
        }

        Status = to;
        UpdatedAt = now;
        return Result.Success();
    }

    /// <summary>Idempotent saga milestone: the vehicle-level reservation is active.</summary>
    public void MarkVehicleReserved(DateTimeOffset now)
    {
        SagaStep = "Reserved";
        VehicleReservedAt = now;
        UpdatedAt = now;
    }

    public void SetSagaStep(string step, DateTimeOffset now)
    {
        SagaStep = Clean(step, 60);
        UpdatedAt = now;
    }

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static string? BlankToNull(string value) => value.Length == 0 ? null : value;
}

/// <summary>
/// Append-only order timeline entry. Every status transition, saga milestone and
/// delivery update appends a row; rows are never updated or deleted.
/// </summary>
public sealed class OrderStatusHistory : AggregateRoot<Guid>
{
    public const int MaxKindLength = 60;
    public const int MaxActorLength = 200;
    public const int MaxNoteLength = 2000;

    private OrderStatusHistory()
    {
    }

    public Guid OrderId { get; private set; }

    /// <summary>Created / StatusChanged / VehicleReserved / VehicleReservationFailed / VehicleReservationExpired / DeliveryUpdated.</summary>
    public string Kind { get; private set; } = string.Empty;

    public string? FromStatus { get; private set; }

    public string? ToStatus { get; private set; }

    public string Actor { get; private set; } = string.Empty;

    public string? Note { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public static OrderStatusHistory Create(
        Guid id,
        Guid orderId,
        string kind,
        string? fromStatus,
        string? toStatus,
        string actor,
        string? note,
        DateTimeOffset now)
    {
        return new OrderStatusHistory
        {
            Id = id,
            OrderId = orderId,
            Kind = Clean(kind, MaxKindLength),
            FromStatus = BlankToNull(Clean(fromStatus, 20)),
            ToStatus = BlankToNull(Clean(toStatus, 20)),
            Actor = Clean(actor, MaxActorLength),
            Note = BlankToNull(Clean(note, MaxNoteLength)),
            CreatedAt = now,
        };
    }

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static string? BlankToNull(string value) => value.Length == 0 ? null : value;
}

/// <summary>
/// Delivery details for an order (1:1). Empty until staff schedules the delivery;
/// updates append a DeliveryUpdated timeline entry. No payment data is stored here.
/// </summary>
public sealed class OrderDelivery : AggregateRoot<Guid>
{
    public const int MaxCityLength = 120;
    public const int MaxAddressLength = 500;
    public const int MaxNotesLength = 1000;

    private OrderDelivery()
    {
    }

    public Guid OrderId { get; private set; }

    public string? City { get; private set; }

    public string? Address { get; private set; }

    public DateTimeOffset? ScheduledAt { get; private set; }

    public string? Notes { get; private set; }

    public string? UpdatedBy { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static OrderDelivery Create(Guid id, Guid orderId, DateTimeOffset now) => new()
    {
        Id = id,
        OrderId = orderId,
        UpdatedAt = now,
    };

    public Result Update(string? city, string? address, DateTimeOffset? scheduledAt, string? notes, string updatedBy, DateTimeOffset now)
    {
        var actor = Clean(updatedBy, 200);
        if (actor.Length == 0)
        {
            return Result.Failure(Error.Validation("order_delivery.actor_required", "A named actor is required."));
        }

        City = BlankToNull(Clean(city, MaxCityLength));
        Address = BlankToNull(Clean(address, MaxAddressLength));
        ScheduledAt = scheduledAt;
        Notes = BlankToNull(Clean(notes, MaxNotesLength));
        UpdatedBy = actor;
        UpdatedAt = now;
        return Result.Success();
    }

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static string? BlankToNull(string value) => value.Length == 0 ? null : value;
}

/// <summary>
/// Per-year order-number allocation row (VEL-2026-000001). Allocation increments
/// NextValue inside the order-creation transaction; the Postgres xmin row version
/// makes concurrent allocations fail optimistic-concurrency and retry safely —
/// COUNT(*) would duplicate numbers under concurrency and must never be used.
/// </summary>
public sealed class OrderNumberCounter
{
    private OrderNumberCounter()
    {
    }

    public int Year { get; private set; }

    public int NextValue { get; private set; }

    public static OrderNumberCounter Create(int year) => new()
    {
        Year = year,
        NextValue = 1,
    };

    /// <summary>Reserves and returns the next sequence value for the year, then advances.</summary>
    public int Take()
    {
        var value = NextValue;
        NextValue++;
        return value;
    }

    public static string Format(int year, int sequence) => $"VEL-{year}-{sequence:D6}";
}
