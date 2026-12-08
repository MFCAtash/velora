using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public interface IEngagementEventStore
{
    Task AddAsync(EngagementEvent engagementEvent, CancellationToken cancellationToken = default);

    Task<EngagementSummary> SummarizeAsync(DateTimeOffset since, int topVehicles, CancellationToken cancellationToken = default);
}
