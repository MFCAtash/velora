using Microsoft.EntityFrameworkCore;
using Velora.Inventory.Application.Inspections;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Infrastructure;

public sealed class VehicleInspectionRepository(InventoryDbContext dbContext) : IVehicleInspectionRepository
{
    public async Task<VehicleInspection?> GetByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        await dbContext.VehicleInspections
            .AsNoTracking()
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.VehicleId == vehicleId, cancellationToken);

    public async Task<VehicleInspection?> GetByVehicleForUpdateAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        await dbContext.VehicleInspections
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.VehicleId == vehicleId, cancellationToken);

    public void Add(VehicleInspection inspection) => dbContext.VehicleInspections.Add(inspection);
}
