using Microsoft.EntityFrameworkCore;
using Velora.Commerce.Application.Pricing;
using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Infrastructure;

public sealed class PriceBookRepository(CommerceDbContext dbContext) : IPriceBookRepository
{
    public async Task<IReadOnlyList<PriceBookEntry>> ListAsync(
        string? vehicleId,
        int take,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.PriceBookEntries.AsQueryable();

        if (!string.IsNullOrWhiteSpace(vehicleId))
        {
            query = query.Where(entry => entry.VehicleId == vehicleId);
        }

        return await query
            .OrderByDescending(entry => entry.RecordedAt)
            .Take(take)
            .ToListAsync(cancellationToken);
    }

    public void Add(PriceBookEntry entry) => dbContext.PriceBookEntries.Add(entry);
}
