using Velora.Commerce.Domain.Orders;
using Velora.Commerce.Domain.Sales;
using Xunit;

namespace Velora.UnitTests.Commerce;

public sealed class OrderTests
{
    private static readonly DateTimeOffset Now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    private static Order CreateOrder() => Order.Create(
        Guid.CreateVersion7(),
        "VEL-2026-000001",
        Guid.CreateVersion7(),
        Guid.CreateVersion7(),
        Guid.CreateVersion7(),
        " bmw-m5-g90-2026 ",
        "BMW",
        "M5",
        2026,
        "Competition",
        "Ali Rezaei",
        "ali@example.com",
        "+989121234567",
        "usd",
        126000m,
        "QT-2026-000001",
        "BANK-REF-1",
        Now);

    private static Order WalkTo(OrderStatus target)
    {
        var order = CreateOrder();
        var path = target switch
        {
            OrderStatus.Confirmed => Array.Empty<OrderStatus>(),
            OrderStatus.Preparation => new[] { OrderStatus.Preparation },
            OrderStatus.Logistics => new[] { OrderStatus.Preparation, OrderStatus.Logistics },
            OrderStatus.Delivered => new[] { OrderStatus.Preparation, OrderStatus.Logistics, OrderStatus.Delivered },
            OrderStatus.Completed => new[] { OrderStatus.Preparation, OrderStatus.Logistics, OrderStatus.Delivered, OrderStatus.Completed },
            OrderStatus.Cancelled => new[] { OrderStatus.Cancelled },
            OrderStatus.Refunded => new[] { OrderStatus.Preparation, OrderStatus.Logistics, OrderStatus.Delivered, OrderStatus.Completed, OrderStatus.Refunded },
            _ => throw new ArgumentOutOfRangeException(nameof(target)),
        };

        foreach (var step in path)
        {
            Assert.True(order.TransitionTo(step, Now).IsSuccess);
        }

        return order;
    }

    [Fact]
    public void Create_TrimsNormalizesAndDefaults()
    {
        var order = CreateOrder();

        Assert.Equal("bmw-m5-g90-2026", order.VehicleId);
        Assert.Equal("USD", order.Currency);
        Assert.Equal(OrderStatus.Confirmed, order.Status);
        Assert.Equal("AwaitingReservation", order.SagaStep);
        Assert.Null(order.VehicleReservedAt);
        Assert.Equal(Now, order.CreatedAt);
    }

    [Fact]
    public void LegalChain_ConfirmedToCompleted_Succeeds()
    {
        var order = CreateOrder();

        Assert.True(order.TransitionTo(OrderStatus.Preparation, Now).IsSuccess);
        Assert.True(order.TransitionTo(OrderStatus.Logistics, Now).IsSuccess);
        Assert.True(order.TransitionTo(OrderStatus.Delivered, Now).IsSuccess);
        Assert.True(order.TransitionTo(OrderStatus.Completed, Now).IsSuccess);
        Assert.Equal(OrderStatus.Completed, order.Status);
    }

    [Theory]
    [InlineData("Confirmed", "Logistics")]
    [InlineData("Confirmed", "Delivered")]
    [InlineData("Confirmed", "Completed")]
    [InlineData("Confirmed", "Refunded")]
    [InlineData("Preparation", "Delivered")]
    [InlineData("Preparation", "Completed")]
    [InlineData("Preparation", "Confirmed")]
    [InlineData("Logistics", "Completed")]
    [InlineData("Logistics", "Preparation")]
    [InlineData("Delivered", "Preparation")]
    [InlineData("Completed", "Preparation")]
    [InlineData("Completed", "Logistics")]
    [InlineData("Cancelled", "Preparation")]
    [InlineData("Cancelled", "Confirmed")]
    [InlineData("Refunded", "Confirmed")]
    [InlineData("Refunded", "Completed")]
    public void IllegalTransitions_FailWithConflict(string fromName, string toName)
    {
        var from = Enum.Parse<OrderStatus>(fromName);
        var to = Enum.Parse<OrderStatus>(toName);
        var order = WalkTo(from);

        var result = order.TransitionTo(to, Now);

        Assert.True(result.IsFailure);
        Assert.Equal("order.transition_invalid", result.Error.Code);
        Assert.Equal(from, order.Status);
    }

    [Fact]
    public void CancelAndRefund_AllowedFromExpectedStates()
    {
        Assert.True(WalkTo(OrderStatus.Confirmed).TransitionTo(OrderStatus.Cancelled, Now).IsSuccess);
        Assert.True(WalkTo(OrderStatus.Preparation).TransitionTo(OrderStatus.Cancelled, Now).IsSuccess);
        Assert.True(WalkTo(OrderStatus.Logistics).TransitionTo(OrderStatus.Cancelled, Now).IsSuccess);
        Assert.True(WalkTo(OrderStatus.Delivered).TransitionTo(OrderStatus.Refunded, Now).IsSuccess);
        Assert.True(WalkTo(OrderStatus.Completed).TransitionTo(OrderStatus.Refunded, Now).IsSuccess);
        Assert.True(WalkTo(OrderStatus.Preparation).TransitionTo(OrderStatus.Refunded, Now).IsFailure);
    }

    [Fact]
    public void MarkVehicleReserved_SetsStepAndTimestamp()
    {
        var order = CreateOrder();
        var reservedAt = Now.AddHours(2);

        order.MarkVehicleReserved(reservedAt);

        Assert.Equal("Reserved", order.SagaStep);
        Assert.Equal(reservedAt, order.VehicleReservedAt);
        Assert.Equal(reservedAt, order.UpdatedAt);
    }

    [Fact]
    public void Counter_TakeIncrements_AndFormatPadsYearSequence()
    {
        var counter = OrderNumberCounter.Create(2026);

        Assert.Equal(1, counter.Take());
        Assert.Equal(2, counter.Take());
        Assert.Equal(3, counter.Take());
        Assert.Equal("VEL-2026-000001", OrderNumberCounter.Format(2026, 1));
        Assert.Equal("VEL-2026-000042", OrderNumberCounter.Format(2026, 42));
        Assert.Equal("VEL-2027-000007", OrderNumberCounter.Format(2027, 7));
    }

    [Fact]
    public void DeliveryUpdate_RequiresActorAndTrimsFields()
    {
        var delivery = OrderDelivery.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), Now);

        var missingActor = delivery.Update(" Tehran ", "  ", Now.AddDays(3), null, " ", Now);
        Assert.True(missingActor.IsFailure);
        Assert.Equal("order_delivery.actor_required", missingActor.Error.Code);

        var ok = delivery.Update(" Tehran ", "  ", Now.AddDays(3), " call first ", "ops@velora.test", Now);
        Assert.True(ok.IsSuccess);
        Assert.Equal("Tehran", delivery.City);
        Assert.Null(delivery.Address);
        Assert.Equal("call first", delivery.Notes);
        Assert.Equal("ops@velora.test", delivery.UpdatedBy);
        Assert.Equal(Now.AddDays(3), delivery.ScheduledAt);
    }

    [Fact]
    public void PurchaseRequestStates_StageOrderStates_AreIndependent()
    {
        // Guard against accidental coupling: CRM pipeline and order lifecycle evolve separately.
        Assert.True(PurchaseRequestStates.CanTransition(PurchaseRequestStatus.Quoted, PurchaseRequestStatus.Accepted));
        Assert.False(OrderStates.CanTransition(OrderStatus.Confirmed, OrderStatus.Completed));
    }
}
