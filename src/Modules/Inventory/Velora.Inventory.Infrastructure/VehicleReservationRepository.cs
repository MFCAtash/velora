using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Inventory.Application;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Infrastructure;

public sealed class VehicleReservationRepository(InventoryDbContext dbContext) : IVehicleReservationRepository
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public Task<VehicleReservation?> GetByIdempotencyKeyAsync(string idempotencyKey, CancellationToken cancellationToken = default) =>
        dbContext.VehicleReservations.FirstOrDefaultAsync(r => r.IdempotencyKey == idempotencyKey, cancellationToken);

    public Task<VehicleReservation?> GetActiveByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        dbContext.VehicleReservations.FirstOrDefaultAsync(r => r.VehicleId == vehicleId && r.Status == VehicleReservationStatus.Active, cancellationToken);

    public Task<VehicleReservation?> GetActiveByOrderAsync(Guid orderId, CancellationToken cancellationToken = default) =>
        dbContext.VehicleReservations.FirstOrDefaultAsync(r => r.OrderId == orderId && r.Status == VehicleReservationStatus.Active, cancellationToken);

    public void Add(VehicleReservation reservation) => dbContext.VehicleReservations.Add(reservation);

    public void AddOutbox(string type, object payload, DateTimeOffset occurredAt) =>
        dbContext.OutboxMessages.Add(new OutboxMessage
        {
            Module = "inventory",
            Type = type,
            Payload = JsonSerializer.Serialize(payload, SerializerOptions),
            OccurredAt = occurredAt,
        });

    public void ClearTracking() => dbContext.ChangeTracker.Clear();
}
