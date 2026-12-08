using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class EfEngagementEventStore(CatalogDbContext dbContext) : IEngagementEventStore
{
    public async Task AddAsync(EngagementEvent engagementEvent, CancellationToken cancellationToken = default)
    {
        dbContext.EngagementEvents.Add(new EngagementEventEntity
        {
            Id = engagementEvent.Id,
            EventType = engagementEvent.EventType,
            VehicleId = engagementEvent.VehicleId,
            ResultCount = engagementEvent.ResultCount,
            OccurredAt = engagementEvent.OccurredAt,
        });

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<EngagementSummary> SummarizeAsync(DateTimeOffset since, int topVehicles, CancellationToken cancellationToken = default)
    {
        var query = dbContext.EngagementEvents.AsNoTracking().Where(e => e.OccurredAt >= since);

        var total = await query.CountAsync(cancellationToken);

        var byTypeRows = await query
            .GroupBy(e => e.EventType)
            .Select(g => new EngagementTypeCount(g.Key, g.Count()))
            .ToListAsync(cancellationToken);
        var byType = byTypeRows.OrderByDescending(c => c.Count).ToList();

        var topVehicleQueryRows = await query
            .Where(e => e.VehicleId != null && e.VehicleId != string.Empty)
            .GroupBy(e => e.VehicleId!)
            .Select(g => new VehicleEngagementCount(g.Key, g.Count()))
            .ToListAsync(cancellationToken);
        var topVehicleRows = topVehicleQueryRows
            .OrderByDescending(c => c.Count)
            .Take(topVehicles)
            .ToList();

        return new EngagementSummary(total, byType, topVehicleRows, since);
    }
}

public sealed class EngagementEventEntity
{
    public Guid Id { get; set; }

    public string EventType { get; set; } = string.Empty;

    public string? VehicleId { get; set; }

    public int? ResultCount { get; set; }

    public DateTimeOffset OccurredAt { get; set; }
}
