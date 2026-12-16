using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure.Search;

/// <summary>
/// Upserts search documents for changed vehicles. Called from <see cref="CatalogDbContext"/> in the
/// same transaction as the vehicle write, so readers never see a stale index after a commit.
/// </summary>
internal static class VehicleSearchIndexWriter
{
    public static async Task SyncAsync(
        CatalogDbContext dbContext,
        IReadOnlyCollection<Vehicle> vehicles,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(dbContext);
        ArgumentNullException.ThrowIfNull(vehicles);

        foreach (var vehicle in vehicles.DistinctBy(vehicle => vehicle.Id, StringComparer.Ordinal))
        {
            var searchText = VehicleSearchText.Build(vehicle);

            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                 INSERT INTO catalog.vehicle_search_documents (vehicle_id, search_text, updated_at)
                 VALUES ({vehicle.Id}, {searchText}, {vehicle.UpdatedAt})
                 ON CONFLICT (vehicle_id) DO UPDATE
                 SET search_text = EXCLUDED.search_text,
                     updated_at = EXCLUDED.updated_at
                 """,
                cancellationToken);
        }
    }
}
