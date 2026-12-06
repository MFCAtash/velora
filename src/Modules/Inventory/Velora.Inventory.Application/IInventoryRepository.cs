using Velora.Inventory.Domain;

namespace Velora.Inventory.Application;

public interface IInventoryRepository
{
    Task<StockItem?> GetStockItemForUpdateAsync(Guid id, CancellationToken cancellationToken = default);

    Task<StockItem?> GetStockItemByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default);

    Task<Reservation?> GetReservationByIdempotencyKeyAsync(string idempotencyKey, CancellationToken cancellationToken = default);

    Task<bool> HasActiveReservationAsync(Guid stockItemId, CancellationToken cancellationToken = default);

    void AddReservation(Reservation reservation);
}

public interface IInventoryUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

/// <summary>Raised when optimistic concurrency detects a concurrent modification.</summary>
public sealed class ConcurrencyConflictException : Exception
{
    public ConcurrencyConflictException() : base("Concurrent modification detected; retry.") { }
}
