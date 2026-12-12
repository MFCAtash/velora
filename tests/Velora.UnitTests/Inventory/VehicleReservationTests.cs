using Velora.Inventory.Domain;
using Velora.UnitTests.Fakes;
using Xunit;

namespace Velora.UnitTests.Inventory;

public sealed class VehicleReservationTests
{
    private static readonly DateTimeOffset Start = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    private static VehicleReservation CreateValid(FakeClock clock) =>
        VehicleReservation.Create("bmw-m5-g90-2026", Guid.CreateVersion7(), "order:test", TimeSpan.FromDays(7), clock).Value;

    [Fact]
    public void Create_ValidationFailures()
    {
        var clock = new FakeClock(Start);
        var orderId = Guid.CreateVersion7();

        var noVehicle = VehicleReservation.Create(" ", orderId, "order:x", TimeSpan.FromDays(1), clock);
        Assert.True(noVehicle.IsFailure);
        Assert.Equal("vehicle_reservation.vehicle_required", noVehicle.Error.Code);

        var noOrder = VehicleReservation.Create("bmw-m5-g90-2026", Guid.Empty, "order:x", TimeSpan.FromDays(1), clock);
        Assert.True(noOrder.IsFailure);
        Assert.Equal("vehicle_reservation.order_required", noOrder.Error.Code);

        var noKey = VehicleReservation.Create("bmw-m5-g90-2026", orderId, " ", TimeSpan.FromDays(1), clock);
        Assert.True(noKey.IsFailure);
        Assert.Equal("vehicle_reservation.idempotency.empty", noKey.Error.Code);

        var noTtl = VehicleReservation.Create("bmw-m5-g90-2026", orderId, "order:x", TimeSpan.Zero, clock);
        Assert.True(noTtl.IsFailure);
        Assert.Equal("vehicle_reservation.ttl.invalid", noTtl.Error.Code);
    }

    [Fact]
    public void Create_Success_IsActiveUntilExpiryBoundary()
    {
        var clock = new FakeClock(Start);
        var reservation = CreateValid(clock);

        Assert.Equal(VehicleReservationStatus.Active, reservation.Status);
        Assert.Equal(Start.AddDays(7), reservation.ExpiresAt);
        Assert.True(reservation.IsActiveAt(Start.AddDays(7).AddSeconds(-1)));
        Assert.False(reservation.IsActiveAt(Start.AddDays(7)));
        Assert.False(reservation.IsActiveAt(Start.AddDays(8)));
    }

    [Fact]
    public void Release_IsIdempotent()
    {
        var clock = new FakeClock(Start);
        var reservation = CreateValid(clock);

        Assert.True(reservation.Release(clock).IsSuccess);
        Assert.Equal(VehicleReservationStatus.Released, reservation.Status);
        var updatedAt = reservation.UpdatedAt;

        clock.Advance(TimeSpan.FromHours(1));
        Assert.True(reservation.Release(clock).IsSuccess);
        Assert.Equal(VehicleReservationStatus.Released, reservation.Status);
        Assert.Equal(updatedAt, reservation.UpdatedAt);
    }

    [Fact]
    public void Expire_OnlyTransitionsOnceAtOrAfterExpiry()
    {
        var clock = new FakeClock(Start);
        var reservation = CreateValid(clock);

        Assert.False(reservation.Expire(clock));
        Assert.Equal(VehicleReservationStatus.Active, reservation.Status);

        clock.Advance(TimeSpan.FromDays(7));
        Assert.True(reservation.Expire(clock));
        Assert.Equal(VehicleReservationStatus.Expired, reservation.Status);

        Assert.False(reservation.Expire(clock));
        Assert.True(reservation.Release(clock).IsSuccess);
        Assert.Equal(VehicleReservationStatus.Expired, reservation.Status);
    }
}
