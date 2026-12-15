using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleMediaRepository(CatalogDbContext dbContext) : IVehicleMediaRepository
{
    public Task<VehicleMedia?> GetByVehicleAndIdAsync(
        string vehicleId,
        long mediaId,
        CancellationToken cancellationToken = default) =>
        dbContext.VehicleMedia
            .FirstOrDefaultAsync(m => m.VehicleId == vehicleId && m.Id == mediaId, cancellationToken);

    public void Add(VehicleMedia media) => dbContext.VehicleMedia.Add(media);
}
