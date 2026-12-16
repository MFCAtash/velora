using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure.Search;

/// <summary>
/// Explicit full rebuild of the catalog search read model (ADR-032). Used by the development
/// startup path after migrations/seed and available to operators after restores or bulk changes.
/// Normal writes are indexed in-transaction by <see cref="CatalogDbContext"/>; this is a safety net,
/// not the primary path.
/// </summary>
public sealed class VehicleSearchIndexer(CatalogDbContext dbContext) : IVehicleSearchIndexer
{
    private const int BatchSize = 500;

    public async Task ReindexAllAsync(CancellationToken cancellationToken = default)
    {
        if (!VehicleSearchSql.IsAvailable(dbContext)) return;

        var offset = 0;
        while (true)
        {
            var batch = await dbContext.Vehicles
                .AsNoTracking()
                .OrderBy(vehicle => vehicle.Id)
                .Skip(offset)
                .Take(BatchSize)
                .ToListAsync(cancellationToken);

            if (batch.Count == 0) break;

            await VehicleSearchIndexWriter.SyncAsync(dbContext, batch, cancellationToken);
            offset += batch.Count;
            if (batch.Count < BatchSize) break;
        }
    }
}
