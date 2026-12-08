using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Commits the Commerce transaction and writes domain events to the module outbox
/// in the same transaction (ADR-017). Relay wiring for the Commerce outbox is a
/// separate deployment step; the Catalog relay is untouched.
/// </summary>
public sealed class CommerceUnitOfWork(CommerceDbContext dbContext) : ICommerceUnitOfWork
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var aggregates = dbContext.ChangeTracker
            .Entries<Listing>()
            .Where(entry => entry.Entity.DomainEvents.Count > 0)
            .Select(entry => (AggregateRoot<Guid>)entry.Entity)
            .Concat(dbContext.ChangeTracker
                .Entries<PriceBookEntry>()
                .Where(entry => entry.Entity.DomainEvents.Count > 0)
                .Select(entry => (AggregateRoot<Guid>)entry.Entity))
            .ToList();

        foreach (var aggregate in aggregates)
        {
            foreach (var domainEvent in aggregate.DomainEvents)
            {
                dbContext.OutboxMessages.Add(new OutboxMessage
                {
                    Module = "commerce",
                    Type = domainEvent.GetType().Name,
                    Payload = JsonSerializer.Serialize(domainEvent, domainEvent.GetType(), SerializerOptions),
                    OccurredAt = domainEvent.OccurredAt,
                    CorrelationId = null,
                    CausationId = null,
                });
            }
        }

        await MarkNewListingPricesAsAddedAsync(cancellationToken);

        var affected = await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var aggregate in aggregates)
        {
            aggregate.ClearDomainEvents();
        }

        return affected;
    }

    /// <summary>
    /// EF can expose a newly assigned navigation value as <see cref="EntityState.Modified"/> when
    /// relationship fixup ran after a tracked aggregate was loaded with no price. Convert those
    /// entries to inserts only when the row is truly absent; genuine updates stay Modified.
    /// </summary>
    private async Task MarkNewListingPricesAsAddedAsync(CancellationToken cancellationToken)
    {
        var candidates = dbContext.ChangeTracker
            .Entries<ListingPrice>()
            .Where(entry => entry.State == EntityState.Modified)
            .ToList();

        if (candidates.Count == 0) return;

        var ids = candidates.Select(entry => entry.Entity.Id).ToList();
        var existingIds = await dbContext.Set<ListingPrice>()
            .AsNoTracking()
            .Where(price => ids.Contains(price.Id))
            .Select(price => price.Id)
            .ToListAsync(cancellationToken);

        foreach (var candidate in candidates)
        {
            if (!existingIds.Contains(candidate.Entity.Id))
            {
                candidate.State = EntityState.Added;
            }
        }
    }
}
