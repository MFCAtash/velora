using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Commits the module transaction and converts domain events into outbox rows in the same transaction.
/// </summary>
public sealed class CatalogUnitOfWork(CatalogDbContext dbContext) : IUnitOfWork
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var aggregates = dbContext.ChangeTracker
            .Entries<Brand>()
            .Where(entry => entry.Entity.DomainEvents.Count > 0)
            .Select(entry => entry.Entity)
            .ToList();

        foreach (var aggregate in aggregates)
        {
            foreach (var domainEvent in aggregate.DomainEvents)
            {
                dbContext.OutboxMessages.Add(new OutboxMessage
                {
                    Module = "catalog",
                    Type = domainEvent.GetType().Name,
                    Payload = JsonSerializer.Serialize(domainEvent, domainEvent.GetType(), SerializerOptions),
                    OccurredAt = domainEvent.OccurredAt,
                    CorrelationId = null,
                    CausationId = null
                });
            }
        }

        var affected = await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var aggregate in aggregates)
        {
            aggregate.ClearDomainEvents();
        }

        return affected;
    }
}
