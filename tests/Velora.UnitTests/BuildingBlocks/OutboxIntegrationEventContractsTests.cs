using Velora.BuildingBlocks.Application;
using Velora.Commerce.Contracts.Events;
using Velora.Inventory.Contracts.Events;

namespace Velora.UnitTests.BuildingBlocks;

/// <summary>
/// Guards the outbox wire compatibility introduced by step 0.1: every integration
/// event keeps its legacy message type and its payload round-trips through the shared
/// serializer, so typed producers and typed consumers cannot silently drift apart.
/// </summary>
public sealed class OutboxIntegrationEventContractsTests
{
    private static readonly DateTimeOffset OccurredAt = new(2026, 12, 14, 10, 30, 0, TimeSpan.Zero);

    [Fact]
    public void MessageTypes_MatchLegacyWireNames()
    {
        Assert.Equal("commerce.order.confirmed", OrderConfirmed.MessageType);
        Assert.Equal("commerce.order.cancelled", OrderCancelled.MessageType);
        Assert.Equal("sales.purchase_request.created", PurchaseRequestCreated.MessageType);
        Assert.Equal("sales.quotation.sent", QuotationSent.MessageType);
        Assert.Equal("sales.quotation.accepted", QuotationAccepted.MessageType);
        Assert.Equal("sales.quotation.rejected", QuotationRejected.MessageType);
        Assert.Equal("sales.finance.confirmed", FinanceConfirmed.MessageType);
        Assert.Equal("inventory.vehicle_reservation.created", VehicleReservationCreated.MessageType);
        Assert.Equal("inventory.vehicle_reservation.failed", VehicleReservationFailed.MessageType);
        Assert.Equal("inventory.vehicle_reservation.expired", VehicleReservationExpired.MessageType);
    }

    [Fact]
    public void EventName_IsTheContractMessageType_NotTheClrName()
    {
        Assert.Equal(OrderConfirmed.MessageType, new OrderConfirmed().EventName);
        Assert.Equal(OrderCancelled.MessageType, new OrderCancelled().EventName);
        Assert.Equal(PurchaseRequestCreated.MessageType, new PurchaseRequestCreated().EventName);
        Assert.Equal(QuotationSent.MessageType, new QuotationSent().EventName);
        Assert.Equal(QuotationAccepted.MessageType, new QuotationAccepted().EventName);
        Assert.Equal(QuotationRejected.MessageType, new QuotationRejected().EventName);
        Assert.Equal(FinanceConfirmed.MessageType, new FinanceConfirmed().EventName);
        Assert.Equal(VehicleReservationCreated.MessageType, new VehicleReservationCreated().EventName);
        Assert.Equal(VehicleReservationFailed.MessageType, new VehicleReservationFailed().EventName);
        Assert.Equal(VehicleReservationExpired.MessageType, new VehicleReservationExpired().EventName);

        // The CLR type name is intentionally NOT the wire name.
        Assert.NotEqual(nameof(OrderConfirmed), new OrderConfirmed().EventName);
    }

    [Fact]
    public void OrderConfirmed_RoundTrips_WithCamelCaseKeys()
    {
        var id = Guid.CreateVersion7();
        var quotationId = Guid.CreateVersion7();
        var purchaseRequestId = Guid.CreateVersion7();
        var original = new OrderConfirmed
        {
            OccurredAt = OccurredAt,
            OrderId = id,
            OrderNumber = "VEL-2026-000001",
            VehicleId = "bmw-m5-g90-2026",
            QuotationId = quotationId,
            PurchaseRequestId = purchaseRequestId,
        };

        var json = OutboxJson.Serialize(original);
        Assert.Contains("\"orderId\"", json);
        Assert.Contains("\"orderNumber\"", json);
        Assert.Contains("\"vehicleId\"", json);
        Assert.Contains("\"quotationId\"", json);
        Assert.Contains("\"purchaseRequestId\"", json);

        var back = OutboxJson.Deserialize<OrderConfirmed>(json);
        Assert.Equal(original.OrderId, back.OrderId);
        Assert.Equal(original.OrderNumber, back.OrderNumber);
        Assert.Equal(original.VehicleId, back.VehicleId);
        Assert.Equal(original.QuotationId, back.QuotationId);
        Assert.Equal(original.PurchaseRequestId, back.PurchaseRequestId);
    }

    [Fact]
    public void OrderCancelled_RoundTrips()
    {
        var original = new OrderCancelled
        {
            OccurredAt = OccurredAt,
            OrderId = Guid.CreateVersion7(),
            OrderNumber = "VEL-2026-000002",
            Reason = "customer asked to cancel",
        };

        var json = OutboxJson.Serialize(original);
        Assert.Contains("\"reason\"", json);

        var back = OutboxJson.Deserialize<OrderCancelled>(json);
        Assert.Equal(original.OrderId, back.OrderId);
        Assert.Equal(original.OrderNumber, back.OrderNumber);
        Assert.Equal(original.Reason, back.Reason);
    }

    [Fact]
    public void PurchaseRequestCreated_RoundTrips()
    {
        var original = new PurchaseRequestCreated
        {
            OccurredAt = OccurredAt,
            PurchaseRequestId = Guid.CreateVersion7(),
            VehicleId = "porsche-911-gt3-rs-2026",
            OwnerUserId = Guid.CreateVersion7(),
        };

        var back = OutboxJson.Deserialize<PurchaseRequestCreated>(OutboxJson.Serialize(original));
        Assert.Equal(original.PurchaseRequestId, back.PurchaseRequestId);
        Assert.Equal(original.VehicleId, back.VehicleId);
        Assert.Equal(original.OwnerUserId, back.OwnerUserId);
    }

    [Fact]
    public void QuotationSent_RoundTrips()
    {
        var original = new QuotationSent
        {
            OccurredAt = OccurredAt,
            QuotationId = Guid.CreateVersion7(),
            PurchaseRequestId = Guid.CreateVersion7(),
            Reference = "Q-2026-000007",
            ContentSha256 = "abc123",
        };

        var json = OutboxJson.Serialize(original);
        Assert.Contains("\"contentSha256\"", json);

        var back = OutboxJson.Deserialize<QuotationSent>(json);
        Assert.Equal(original.QuotationId, back.QuotationId);
        Assert.Equal(original.PurchaseRequestId, back.PurchaseRequestId);
        Assert.Equal(original.Reference, back.Reference);
        Assert.Equal(original.ContentSha256, back.ContentSha256);
    }

    [Fact]
    public void QuotationAccepted_RoundTrips()
    {
        var original = new QuotationAccepted
        {
            OccurredAt = OccurredAt,
            QuotationId = Guid.CreateVersion7(),
            PurchaseRequestId = Guid.CreateVersion7(),
            Reference = "Q-2026-000008",
            ContentSha256 = "def456",
        };

        var back = OutboxJson.Deserialize<QuotationAccepted>(OutboxJson.Serialize(original));
        Assert.Equal(original.QuotationId, back.QuotationId);
        Assert.Equal(original.PurchaseRequestId, back.PurchaseRequestId);
        Assert.Equal(original.Reference, back.Reference);
        Assert.Equal(original.ContentSha256, back.ContentSha256);
    }

    [Fact]
    public void QuotationRejected_RoundTrips()
    {
        var original = new QuotationRejected
        {
            OccurredAt = OccurredAt,
            QuotationId = Guid.CreateVersion7(),
            PurchaseRequestId = Guid.CreateVersion7(),
            Reference = "Q-2026-000009",
        };

        var back = OutboxJson.Deserialize<QuotationRejected>(OutboxJson.Serialize(original));
        Assert.Equal(original.QuotationId, back.QuotationId);
        Assert.Equal(original.PurchaseRequestId, back.PurchaseRequestId);
        Assert.Equal(original.Reference, back.Reference);
    }

    [Fact]
    public void FinanceConfirmed_RoundTrips()
    {
        var original = new FinanceConfirmed
        {
            OccurredAt = OccurredAt,
            QuotationId = Guid.CreateVersion7(),
            PurchaseRequestId = Guid.CreateVersion7(),
            Reference = "Q-2026-000010",
            ContentSha256 = "ghi789",
            Amount = 126_500m,
            Currency = "USD",
        };

        var json = OutboxJson.Serialize(original);
        Assert.Contains("\"amount\"", json);
        Assert.Contains("\"currency\"", json);

        var back = OutboxJson.Deserialize<FinanceConfirmed>(json);
        Assert.Equal(original.QuotationId, back.QuotationId);
        Assert.Equal(original.PurchaseRequestId, back.PurchaseRequestId);
        Assert.Equal(original.Reference, back.Reference);
        Assert.Equal(original.ContentSha256, back.ContentSha256);
        Assert.Equal(original.Amount, back.Amount);
        Assert.Equal(original.Currency, back.Currency);
    }

    [Fact]
    public void VehicleReservationCreated_RoundTrips()
    {
        var original = new VehicleReservationCreated
        {
            OccurredAt = OccurredAt,
            OrderId = Guid.CreateVersion7(),
            VehicleId = "bmw-m5-g90-2026",
            ReservationId = Guid.CreateVersion7(),
            ExpiresAt = OccurredAt.AddDays(7),
        };

        var json = OutboxJson.Serialize(original);
        Assert.Contains("\"reservationId\"", json);
        Assert.Contains("\"expiresAt\"", json);

        var back = OutboxJson.Deserialize<VehicleReservationCreated>(json);
        Assert.Equal(original.OrderId, back.OrderId);
        Assert.Equal(original.VehicleId, back.VehicleId);
        Assert.Equal(original.ReservationId, back.ReservationId);
        Assert.Equal(original.ExpiresAt, back.ExpiresAt);
    }

    [Fact]
    public void VehicleReservationFailed_RoundTrips()
    {
        var original = new VehicleReservationFailed
        {
            OccurredAt = OccurredAt,
            OrderId = Guid.CreateVersion7(),
            VehicleId = "bmw-m5-g90-2026",
            Reason = "vehicle_already_reserved",
        };

        var back = OutboxJson.Deserialize<VehicleReservationFailed>(OutboxJson.Serialize(original));
        Assert.Equal(original.OrderId, back.OrderId);
        Assert.Equal(original.VehicleId, back.VehicleId);
        Assert.Equal(original.Reason, back.Reason);
    }

    [Fact]
    public void VehicleReservationExpired_RoundTrips()
    {
        var original = new VehicleReservationExpired
        {
            OccurredAt = OccurredAt,
            OrderId = Guid.CreateVersion7(),
            VehicleId = "bmw-m5-g90-2026",
            ReservationId = Guid.CreateVersion7(),
        };

        var back = OutboxJson.Deserialize<VehicleReservationExpired>(OutboxJson.Serialize(original));
        Assert.Equal(original.OrderId, back.OrderId);
        Assert.Equal(original.VehicleId, back.VehicleId);
        Assert.Equal(original.ReservationId, back.ReservationId);
    }

    [Fact]
    public void LegacyPayloadWithoutEnvelopeFields_StillDeserializes()
    {
        // Rows written before step 0.1 carried only business fields (no eventId/occurredAt).
        const string legacyJson =
            "{\"orderId\":\"018f2a3c-0000-7000-8000-000000000001\",\"orderNumber\":\"VEL-2026-000042\",\"vehicleId\":\"bmw-m5-g90-2026\",\"quotationId\":\"018f2a3c-0000-7000-8000-000000000002\",\"purchaseRequestId\":\"018f2a3c-0000-7000-8000-000000000003\"}";

        var back = OutboxJson.Deserialize<OrderConfirmed>(legacyJson);
        Assert.Equal(Guid.Parse("018f2a3c-0000-7000-8000-000000000001"), back.OrderId);
        Assert.Equal("VEL-2026-000042", back.OrderNumber);
        Assert.Equal("bmw-m5-g90-2026", back.VehicleId);
    }
}
