using Velora.BuildingBlocks.Contracts;

namespace Velora.Commerce.Contracts.Events;

/// <summary>
/// Commerce-owned integration events published through the transactional outbox.
/// Each record carries the exact legacy wire name in <see cref="MessageType"/>; the
/// <c>EventName</c> override keeps it stable while the C# type name is free to change.
/// </summary>
public static class CommerceEventTypes
{
    public const string OrderConfirmed = "commerce.order.confirmed";
    public const string OrderCancelled = "commerce.order.cancelled";
    public const string PurchaseRequestCreated = "sales.purchase_request.created";
    public const string QuotationSent = "sales.quotation.sent";
    public const string QuotationAccepted = "sales.quotation.accepted";
    public const string QuotationRejected = "sales.quotation.rejected";
    public const string FinanceConfirmed = "sales.finance.confirmed";
}

/// <summary>Order saga: finance confirmed; creates the order and requests the vehicle reservation.</summary>
public sealed record OrderConfirmed : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.OrderConfirmed;

    public override string EventName => MessageType;

    public Guid OrderId { get; init; }

    public string OrderNumber { get; init; } = string.Empty;

    public string VehicleId { get; init; } = string.Empty;

    public Guid QuotationId { get; init; }

    public Guid PurchaseRequestId { get; init; }
}

/// <summary>Order saga compensation: the order was cancelled; the reservation must be released.</summary>
public sealed record OrderCancelled : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.OrderCancelled;

    public override string EventName => MessageType;

    public Guid OrderId { get; init; }

    public string OrderNumber { get; init; } = string.Empty;

    public string? Reason { get; init; }
}

/// <summary>CRM hand-off: a customer submitted a purchase request.</summary>
public sealed record PurchaseRequestCreated : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.PurchaseRequestCreated;

    public override string EventName => MessageType;

    public Guid PurchaseRequestId { get; init; }

    public string VehicleId { get; init; } = string.Empty;

    public Guid? OwnerUserId { get; init; }
}

/// <summary>Sales: a quotation was sent to the customer.</summary>
public sealed record QuotationSent : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.QuotationSent;

    public override string EventName => MessageType;

    public Guid QuotationId { get; init; }

    public Guid PurchaseRequestId { get; init; }

    public string Reference { get; init; } = string.Empty;

    public string ContentSha256 { get; init; } = string.Empty;
}

/// <summary>Sales: the customer accepted a quotation; awaits finance confirmation.</summary>
public sealed record QuotationAccepted : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.QuotationAccepted;

    public override string EventName => MessageType;

    public Guid QuotationId { get; init; }

    public Guid PurchaseRequestId { get; init; }

    public string Reference { get; init; } = string.Empty;

    public string ContentSha256 { get; init; } = string.Empty;
}

/// <summary>Sales: the customer rejected a quotation.</summary>
public sealed record QuotationRejected : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.QuotationRejected;

    public override string EventName => MessageType;

    public Guid QuotationId { get; init; }

    public Guid PurchaseRequestId { get; init; }

    public string Reference { get; init; } = string.Empty;
}

/// <summary>Sales: finance verified the bank transfer; starts the order saga.</summary>
public sealed record FinanceConfirmed : IntegrationEvent
{
    public const string MessageType = CommerceEventTypes.FinanceConfirmed;

    public override string EventName => MessageType;

    public Guid QuotationId { get; init; }

    public Guid PurchaseRequestId { get; init; }

    public string Reference { get; init; } = string.Empty;

    public string ContentSha256 { get; init; } = string.Empty;

    public decimal Amount { get; init; }

    public string Currency { get; init; } = string.Empty;
}
