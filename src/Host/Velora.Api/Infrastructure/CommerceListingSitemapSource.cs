using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Infrastructure;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Read-only Commerce query for the Catalog sitemap endpoint (B-08). Catalog owns the sitemap
/// route; Commerce contributes the public listing references so the API sitemap matches the
/// prerendered routes. Drafts, paused and archived listings are never exposed.
/// </summary>
public sealed class CommerceListingSitemapSource(CommerceDbContext db) : IPublicListingSitemapSource
{
    public async Task<IReadOnlyList<string>> GetReferencesAsync(CancellationToken cancellationToken = default)
    {
        return await db.Listings
            .AsNoTracking()
            .Where(listing => listing.Status == ListingStatus.Active || listing.Status == ListingStatus.Reference)
            .Where(listing => listing.Images.Any(image => image.File.Trim() != ""))
            .OrderBy(listing => listing.Reference)
            .Select(listing => listing.Reference)
            .ToListAsync(cancellationToken);
    }
}
