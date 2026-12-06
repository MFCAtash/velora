using Microsoft.EntityFrameworkCore;
using Velora.Inventory.Application;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Infrastructure;

public sealed class InventoryRepository(InventoryDbContext dbContext) : IInventoryRepository
{
    public Task<StockItem?> GetStockItemForUpdateAsync(Guid id, CancellationToken cancellationToken = default) =>
        dbContext.StockItems.Include(s => s.Movements).FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

    public Task<StockItem?> GetStockItemByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        dbContext.StockItems.Include(s => s.Movements).FirstOrDefaultAsync(s => s.VehicleId == vehicleId, cancellationToken);

    public Task<Reservation?> GetReservationByIdempotencyKeyAsync(string idempotencyKey, CancellationToken cancellationToken = default) =>
        dbContext.Reservations.FirstOrDefaultAsync(r => r.IdempotencyKey == idempotencyKey, cancellationToken);

    public async Task<bool> HasActiveReservationAsync(Guid stockItemId, CancellationToken cancellationToken = default) =>
        await dbContext.Reservations.AnyAsync(
            r => r.StockItemId == stockItemId && (r.Status == ReservationStatus.Pending || r.Status == ReservationStatus.Confirmed),
            cancellationToken);

    public void AddReservation(Reservation reservation) => dbContext.Reservations.Add(reservation);
}

public sealed class InventoryUnitOfWork(InventoryDbContext dbContext) : IInventoryUnitOfWork
{
    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConcurrencyConflictException();
        }
    }
}
