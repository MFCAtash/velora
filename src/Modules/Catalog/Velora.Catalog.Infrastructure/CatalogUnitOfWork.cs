using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Domain.Vehicles.Events;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Commits the module transaction and converts domain events into outbox rows in the same transaction.
/// </summary>
public sealed class CatalogUnitOfWork(CatalogDbContext dbContext) : IUnitOfWork
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var brandAggregates = dbContext.ChangeTracker
            .Entries<Brand>()
            .Where(entry => entry.Entity.DomainEvents.Count > 0)
            .Select(entry => entry.Entity)
            .ToList();
        var vehicleAggregates = dbContext.ChangeTracker
            .Entries<Vehicle>()
            .Where(entry => entry.Entity.DomainEvents.Count > 0)
            .Select(entry => entry.Entity)
            .ToList();

        var events = brandAggregates
            .SelectMany(aggregate => aggregate.DomainEvents)
            .Concat(vehicleAggregates.SelectMany(aggregate => aggregate.DomainEvents))
            .ToList();

        foreach (var domainEvent in events)
        {
            dbContext.OutboxMessages.Add(new OutboxMessage
            {
                Module = "catalog",
                Type = domainEvent.GetType().Name,
                Payload = JsonSerializer.Serialize(domainEvent, domainEvent.GetType(), SerializerOptions),
                OccurredAt = domainEvent.OccurredAt,
                // Delayed delivery for scheduled publishing (F5B); the relay only claims rows
                // whose next_attempt_at is due, so other events keep immediate delivery.
                NextAttemptAt = domainEvent is VehiclePublishScheduled scheduled
                    ? scheduled.ScheduledAt
                    : null,
                CorrelationId = null,
                CausationId = null
            });
        }

        var affected = await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var aggregate in brandAggregates)
        {
            aggregate.ClearDomainEvents();
        }

        foreach (var aggregate in vehicleAggregates)
        {
            aggregate.ClearDomainEvents();
        }

        return affected;
    }
}
