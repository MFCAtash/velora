using Velora.BuildingBlocks.Domain;

namespace Velora.Inventory.Domain;

/// <summary>
/// Soft/hard reservation with TTL (P3). Unique active reservation per stock unit
/// is enforced by infrastructure (partial unique index) + optimistic concurrency.
/// Idempotency key prevents duplicate reservations on retry.
/// </summary>
public sealed class Reservation : AggregateRoot<Guid>, IAuditable
{
    private Reservation() { }

    private Reservation(Guid id, Guid stockItemId, string vehicleId, ReservationKind kind,
        string idempotencyKey, DateTimeOffset expiresAt, DateTimeOffset now) : base(id)
    {
        StockItemId = stockItemId;
        VehicleId = vehicleId;
        Kind = kind;
        IdempotencyKey = idempotencyKey;
        Status = ReservationStatus.Pending;
        ExpiresAt = expiresAt;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid StockItemId { get; private set; }

    public string VehicleId { get; private set; } = string.Empty;

    public ReservationKind Kind { get; private set; }

    public ReservationStatus Status { get; private set; }

    public string IdempotencyKey { get; private set; } = string.Empty;

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public bool IsActive(DateTimeOffset now) =>
        (Status is ReservationStatus.Pending or ReservationStatus.Confirmed) && ExpiresAt > now;

    public static Result<Reservation> Create(
        Guid stockItemId,
        string vehicleId,
        ReservationKind kind,
        string idempotencyKey,
        TimeSpan ttl,
        IClock clock)
    {
        if (string.IsNullOrWhiteSpace(idempotencyKey))
        {
            return Result.Failure<Reservation>(Error.Validation("reservation.idempotency.empty", "Idempotency-Key is required."));
        }

        if (ttl <= TimeSpan.Zero)
        {
            return Result.Failure<Reservation>(Error.Validation("reservation.ttl.invalid", "TTL must be positive."));
        }

        var now = clock.UtcNow;
        return Result.Success(new Reservation(
            Guid.CreateVersion7(), stockItemId, vehicleId, kind, idempotencyKey.Trim(), now + ttl, now));
    }

    public Result Confirm(IClock clock)
    {
        if (Status != ReservationStatus.Pending)
        {
            return Result.Failure(Error.Conflict("reservation.state", "Only a pending reservation can be confirmed."));
        }

        Status = ReservationStatus.Confirmed;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public Result Release(IClock clock)
    {
        if (Status is ReservationStatus.Released or ReservationStatus.Expired)
        {
            return Result.Success();
        }

        Status = ReservationStatus.Released;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public void Expire(IClock clock)
    {
        if ((Status is ReservationStatus.Pending or ReservationStatus.Confirmed) && ExpiresAt <= clock.UtcNow)
        {
            Status = ReservationStatus.Expired;
            UpdatedAt = clock.UtcNow;
        }
    }
}

public enum ReservationKind
{
    Soft,
    Hard
}

public enum ReservationStatus
{
    Pending,
    Confirmed,
    Released,
    Expired
}
