using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Contracts;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Inventory.Application;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Infrastructure;

public sealed class VehicleReservationRepository(InventoryDbContext dbContext) : IVehicleReservationRepository
{
    public Task<VehicleReservation?> GetByIdempotencyKeyAsync(string idempotencyKey, CancellationToken cancellationToken = default) =>
        dbContext.VehicleReservations.FirstOrDefaultAsync(r => r.IdempotencyKey == idempotencyKey, cancellationToken);

    public Task<VehicleReservation?> GetActiveByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        dbContext.VehicleReservations.FirstOrDefaultAsync(r => r.VehicleId == vehicleId && r.Status == VehicleReservationStatus.Active, cancellationToken);

    public Task<VehicleReservation?> GetActiveByOrderAsync(Guid orderId, CancellationToken cancellationToken = default) =>
        dbContext.VehicleReservations.FirstOrDefaultAsync(r => r.OrderId == orderId && r.Status == VehicleReservationStatus.Active, cancellationToken);

    public void Add(VehicleReservation reservation) => dbContext.VehicleReservations.Add(reservation);

    public void AddOutbox<TEvent>(TEvent integrationEvent)
        where TEvent : IntegrationEvent =>
        dbContext.OutboxMessages.Add(new OutboxMessage
        {
            Id = integrationEvent.EventId,
            Module = "inventory",
            Type = integrationEvent.EventName,
            Payload = OutboxJson.Serialize(integrationEvent),
            OccurredAt = integrationEvent.OccurredAt,
            CorrelationId = integrationEvent.CorrelationId,
            CausationId = integrationEvent.CausationId,
        });

    public void ClearTracking() => dbContext.ChangeTracker.Clear();
}
