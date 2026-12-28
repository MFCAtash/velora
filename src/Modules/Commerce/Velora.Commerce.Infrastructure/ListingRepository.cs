using Microsoft.EntityFrameworkCore;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Infrastructure;

public sealed class ListingRepository(CommerceDbContext dbContext) : IListingRepository
{
    public Task<Listing?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        Query().FirstOrDefaultAsync(listing => listing.Id == id, cancellationToken);

    public Task<Listing?> GetByVehicleIdAsync(string vehicleId, CancellationToken cancellationToken = default) =>
        Query().FirstOrDefaultAsync(listing => listing.VehicleId == vehicleId, cancellationToken);

    public Task<Listing?> GetByReferenceAsync(string reference, CancellationToken cancellationToken = default) =>
        Query().FirstOrDefaultAsync(listing => listing.Reference == reference, cancellationToken);

    public async Task<(IReadOnlyList<Listing> Items, long Total)> ListAsync(
        int page,
        int pageSize,
        ListingStatus? status,
        string? vehicleId,
        bool publicOnly,
        CancellationToken cancellationToken = default)
    {
        var query = Query();

        if (status is not null)
        {
            query = query.Where(listing => listing.Status == status);
        }
        else if (publicOnly)
        {
            // Anonymous/customer callers see the reference catalogue together with any
            // legally activated listings. Drafts, paused and archived rows stay hidden.
            query = query.Where(listing =>
                listing.Status == ListingStatus.Active || listing.Status == ListingStatus.Reference);
        }

        if (publicOnly)
        {
            // A storefront card without a cover image is not a valid public offering; listings
            // whose images were never attached (or were removed) stay out of public responses.
            query = query.Where(listing => listing.Images.Any(image => image.File.Trim() != ""));
        }

        if (!string.IsNullOrWhiteSpace(vehicleId))
        {
            query = query.Where(listing => listing.VehicleId == vehicleId);
        }

        var total = await query.LongCountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(listing => listing.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public Task<bool> ReferenceExistsAsync(string reference, CancellationToken cancellationToken = default) =>
        dbContext.Listings.AnyAsync(listing => listing.Reference == reference, cancellationToken);

    public void Add(Listing listing) => dbContext.Listings.Add(listing);

    private IQueryable<Listing> Query() =>
        dbContext.Listings
            .Include(listing => listing.Price)
            .Include(listing => listing.PendingPriceChange)
            .Include(listing => listing.Images);
}
