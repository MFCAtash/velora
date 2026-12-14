using Velora.BuildingBlocks.Domain;

namespace Velora.Inventory.Domain;

/// <summary>
/// Physical stock unit (P3). NOT Catalog reference data. Owns VIN (stored encrypted
/// by infrastructure; never logged/exposed in catalog; no PII/secret leakage),
/// location and concurrency-safe quantity.
/// </summary>
public sealed class StockItem : AggregateRoot<Guid>, IAuditable
{
    public const int MaxActiveReservationsDefault = 1;

    private readonly List<StockMovement> _movements = [];

    private StockItem() { }

    private StockItem(Guid id, string vehicleId, string? vinEncrypted, string location, int quantity, DateTimeOffset now)
        : base(id)
    {
        VehicleId = vehicleId;
        VinEncrypted = vinEncrypted;
        Location = location;
        QuantityAvailable = quantity;
        Status = StockStatus.Available;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string VehicleId { get; private set; } = string.Empty;

    /// <summary>VIN ciphertext. Never logged; only released to authorized roles. Not PII/secret in clear.</summary>
    public string? VinEncrypted { get; private set; }

    public string Location { get; private set; } = string.Empty;

    public int QuantityAvailable { get; private set; }

    public StockStatus Status { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>Optimistic concurrency token (Postgres xmin in EF; in-memory version for tests).</summary>
    public uint RowVersion { get; private set; }

    public IReadOnlyCollection<StockMovement> Movements => _movements.AsReadOnly();

    public static Result<StockItem> Create(
        string vehicleId,
        string? vinEncrypted,
        string location,
        int quantity,
        IClock clock)
    {
        if (string.IsNullOrWhiteSpace(vehicleId))
        {
            return Result.Failure<StockItem>(Error.Validation("stock.vehicle.empty", "Vehicle id is required."));
        }

        if (string.IsNullOrWhiteSpace(location))
        {
            return Result.Failure<StockItem>(Error.Validation("stock.location.empty", "Location is required."));
        }

        if (quantity < 0)
        {
            return Result.Failure<StockItem>(Error.Validation("stock.quantity.negative", "Quantity cannot be negative."));
        }

        return Result.Success(new StockItem(Guid.CreateVersion7(), vehicleId.Trim(), vinEncrypted, location.Trim(), quantity, clock.UtcNow));
    }

    /// <summary>
    /// Atomically reserves one unit. Caller persists with optimistic concurrency;
    /// two concurrent reservations on the last unit: exactly one succeeds.
    /// </summary>
    public Result Reserve(string reason, IClock clock)
    {
        if (Status is StockStatus.Retired)
        {
            return Result.Failure(Error.Conflict("stock.retired", "Stock item is retired."));
        }

        if (QuantityAvailable < 1)
        {
            return Result.Failure(Error.Conflict("stock.insufficient", "No unit available."));
        }

        QuantityAvailable -= 1;
        Status = QuantityAvailable == 0 ? StockStatus.Reserved : Status;
        Touch(clock);
        _movements.Add(new StockMovement(Id, StockMovementType.Reserve, -1, reason, clock.UtcNow));
        return Result.Success();
    }

    public Result Release(string reason, IClock clock)
    {
        QuantityAvailable += 1;
        if (Status is StockStatus.Reserved)
        {
            Status = StockStatus.Available;
        }

        Touch(clock);
        _movements.Add(new StockMovement(Id, StockMovementType.Release, +1, reason, clock.UtcNow));
        return Result.Success();
    }

    public Result Adjust(int delta, string reason, IClock clock)
    {
        var next = QuantityAvailable + delta;
        if (next < 0)
        {
            return Result.Failure(Error.Conflict("stock.quantity.negative", "Adjustment would go negative."));
        }

        QuantityAvailable = next;
        Touch(clock);
        _movements.Add(new StockMovement(Id, StockMovementType.Adjust, delta, reason, clock.UtcNow));
        return Result.Success();
    }

    private void Touch(IClock clock)
    {
        UpdatedAt = clock.UtcNow;
        RowVersion++;
    }
}

public enum StockStatus
{
    Available,
    Reserved,
    Retired
}

public enum StockMovementType
{
    Reserve,
    Release,
    Adjust
}

public sealed class StockMovement
{
    public StockMovement() { }

    public StockMovement(Guid stockItemId, StockMovementType type, int delta, string reason, DateTimeOffset occurredAt)
    {
        Id = Guid.CreateVersion7();
        StockItemId = stockItemId;
        Type = type;
        Delta = delta;
        Reason = reason;
        OccurredAt = occurredAt;
    }

    public Guid Id { get; private set; }

    public Guid StockItemId { get; private set; }

    public StockMovementType Type { get; private set; }

    public int Delta { get; private set; }

    public string Reason { get; private set; } = string.Empty;

    public DateTimeOffset OccurredAt { get; private set; }
}
