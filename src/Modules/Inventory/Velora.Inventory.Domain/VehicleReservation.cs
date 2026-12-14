using Velora.BuildingBlocks.Domain;

namespace Velora.Inventory.Domain;

/// <summary>
/// Hard vehicle-level reservation (ADR-015): at most one Active row per vehicle
/// (partial unique index in infrastructure) once finance is confirmed for an order.
/// Distinct from the stock-unit <see cref="Reservation"/> used by the stock flow:
/// this one is keyed by (vehicleId, orderId) and is what the order saga creates.
/// </summary>
public sealed class VehicleReservation : AggregateRoot<Guid>, IAuditable
{
    public const int MaxVehicleIdLength = 120;
    public const int MaxIdempotencyKeyLength = 256;

    private VehicleReservation()
    {
    }

    private VehicleReservation(Guid id, string vehicleId, Guid orderId, string idempotencyKey, DateTimeOffset expiresAt, DateTimeOffset now)
        : base(id)
    {
        VehicleId = vehicleId;
        OrderId = orderId;
        IdempotencyKey = idempotencyKey;
        Status = VehicleReservationStatus.Active;
        ExpiresAt = expiresAt;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string VehicleId { get; private set; } = string.Empty;

    public Guid OrderId { get; private set; }

    public VehicleReservationStatus Status { get; private set; }

    public string IdempotencyKey { get; private set; } = string.Empty;

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public bool IsActiveAt(DateTimeOffset now) => Status == VehicleReservationStatus.Active && ExpiresAt > now;

    public static Result<VehicleReservation> Create(
        string vehicleId,
        Guid orderId,
        string idempotencyKey,
        TimeSpan ttl,
        IClock clock)
    {
        var vehicle = (vehicleId ?? string.Empty).Trim();
        if (vehicle.Length == 0)
        {
            return Result.Failure<VehicleReservation>(Error.Validation("vehicle_reservation.vehicle_required", "VehicleId is required."));
        }

        if (orderId == Guid.Empty)
        {
            return Result.Failure<VehicleReservation>(Error.Validation("vehicle_reservation.order_required", "OrderId is required."));
        }

        var key = (idempotencyKey ?? string.Empty).Trim();
        if (key.Length == 0)
        {
            return Result.Failure<VehicleReservation>(Error.Validation("vehicle_reservation.idempotency.empty", "Idempotency-Key is required."));
        }

        if (ttl <= TimeSpan.Zero)
        {
            return Result.Failure<VehicleReservation>(Error.Validation("vehicle_reservation.ttl.invalid", "TTL must be positive."));
        }

        var now = clock.UtcNow;
        return Result.Success(new VehicleReservation(
            Guid.CreateVersion7(),
            vehicle.Length > MaxVehicleIdLength ? vehicle[..MaxVehicleIdLength] : vehicle,
            orderId,
            key.Length > MaxIdempotencyKeyLength ? key[..MaxIdempotencyKeyLength] : key,
            now + ttl,
            now));
    }

    /// <summary>Idempotent: releasing an already released/expired row succeeds silently.</summary>
    public Result Release(IClock clock)
    {
        if (Status is VehicleReservationStatus.Released or VehicleReservationStatus.Expired)
        {
            return Result.Success();
        }

        Status = VehicleReservationStatus.Released;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    /// <returns>True when this call transitioned the row to Expired.</returns>
    public bool Expire(IClock clock)
    {
        if (Status != VehicleReservationStatus.Active || ExpiresAt > clock.UtcNow)
        {
            return false;
        }

        Status = VehicleReservationStatus.Expired;
        UpdatedAt = clock.UtcNow;
        return true;
    }
}

public enum VehicleReservationStatus
{
    Active,
    Released,
    Expired,
}
