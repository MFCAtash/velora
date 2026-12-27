using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Application.Sales;

public sealed record OrderDto(
    Guid Id,
    string OrderNumber,
    Guid QuotationId,
    Guid PurchaseRequestId,
    Guid? OwnerUserId,
    string VehicleId,
    string BrandName,
    string ModelName,
    int ModelYear,
    string TrimName,
    string CustomerName,
    string CustomerEmail,
    string CustomerPhone,
    string Currency,
    decimal TotalAmount,
    string QuotationReference,
    string? BankTransferReference,
    string Status,
    string SagaStep,
    DateTimeOffset? VehicleReservedAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record OrderTimelineItemDto(
    Guid Id,
    Guid OrderId,
    string Kind,
    string? FromStatus,
    string? ToStatus,
    string Actor,
    string? Note,
    DateTimeOffset CreatedAt);

public sealed record OrderDeliveryDto(
    Guid Id,
    Guid OrderId,
    string? City,
    string? Address,
    DateTimeOffset? ScheduledAt,
    string? Notes,
    string? UpdatedBy,
    DateTimeOffset UpdatedAt);

public sealed record TransitionOrderInput(string ToStatus, string? Note = null);

public sealed record UpdateOrderDeliveryInput(
    string? City,
    string? Address,
    DateTimeOffset? ScheduledAt,
    string? Notes);

/// <summary>Staff/customer order reads and transitions. Customer reads are owner-scoped (anti-IDOR).</summary>
public interface IOrderService
{
    Task<Result<IReadOnlyList<OrderDto>>> ListOrdersAsync(SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<OrderDto>>> ListMyOrdersAsync(Guid ownerUserId, CancellationToken cancellationToken = default);

    Task<Result<OrderDto>> GetOrderAsync(Guid id, Guid? actorUserId, bool isStaff, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<OrderTimelineItemDto>>> GetTimelineAsync(Guid id, Guid? actorUserId, bool isStaff, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<OrderDto>> TransitionAsync(Guid id, TransitionOrderInput input, string actor, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<OrderDeliveryDto>> UpdateDeliveryAsync(Guid id, UpdateOrderDeliveryInput input, string actor, SalesActorScope scope, CancellationToken cancellationToken = default);
}

/// <summary>
/// Order saga (ADR-015, choreography via the transactional outbox):
/// finance confirmation creates the order and number; the inventory module then
/// reserves the vehicle; reservation outcomes are recorded back on the order.
/// Every step is business-idempotent: redelivery after a transient failure
/// re-runs safely, and a second delivery after success is a no-op.
/// </summary>
public interface IOrderSagaService
{
    Task HandleFinanceConfirmedAsync(Guid quotationId, CancellationToken cancellationToken = default);

    Task HandleVehicleReservationCreatedAsync(Guid orderId, CancellationToken cancellationToken = default);

    Task HandleVehicleReservationFailedAsync(Guid orderId, string? reason, CancellationToken cancellationToken = default);

    Task HandleVehicleReservationExpiredAsync(Guid orderId, CancellationToken cancellationToken = default);
}
