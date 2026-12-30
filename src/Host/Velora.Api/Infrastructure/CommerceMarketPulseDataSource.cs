using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Decision;
using Velora.Catalog.Infrastructure;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Infrastructure;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Read-only Commerce + Catalog join for the public market pulse endpoint (ADR-037). Only public,
/// non-concept, settlement-currency listings in Active/Reference status are read, and only the
/// aggregate dimensions (body/fuel from Catalog reference data), price snapshot summary and
/// creation date are projected. Listing ids, seller data, VIN and inventory are never selected.
/// </summary>
public sealed class CommerceMarketPulseDataSource(CommerceDbContext commerce, CatalogDbContext catalog)
    : IMarketPulseDataSource
{
    public async Task<IReadOnlyList<MarketPulseListing>> GetPublicListingsAsync(
        CancellationToken cancellationToken = default)
    {
        var rows = await commerce.Listings
            .AsNoTracking()
            .Where(listing => listing.Status == ListingStatus.Active || listing.Status == ListingStatus.Reference)
            .Where(listing => listing.Type != ListingType.Concept)
            .Where(listing => listing.Currency == Listing.SettlementCurrency)
            // Mirror the storefront public visibility rule: a public offering requires a cover image.
            .Where(listing => listing.Images.Any(image => image.File.Trim() != ""))
            .Select(listing => new
            {
                listing.VehicleId,
                listing.CreatedAt,
                PriceAmount = listing.Price == null
                    ? null
                    : listing.Price.FinalPriceUsd
                        ?? listing.Price.EstimatedLandedPrice
                        ?? listing.Price.MarketPrice
                        ?? listing.Price.BasePrice,
                PriceVerified = listing.Price != null
                    && listing.Price.Verified
                    && listing.Price.Currency == Listing.SettlementCurrency,
            })
            .ToListAsync(cancellationToken);
        if (rows.Count == 0)
        {
            return [];
        }

        var ids = rows.Select(row => row.VehicleId).Distinct(StringComparer.Ordinal).ToArray();
        var vehicles = await catalog.Vehicles
            .AsNoTracking()
            .Where(vehicle => ids.Contains(vehicle.Id))
            .Select(vehicle => new { vehicle.Id, vehicle.BodyType, vehicle.FuelType })
            .ToDictionaryAsync(vehicle => vehicle.Id, StringComparer.Ordinal, cancellationToken);

        var result = new List<MarketPulseListing>(rows.Count);
        foreach (var row in rows)
        {
            // Listings without a matching Catalog vehicle cannot be classified by body/fuel; they
            // are left out of every aggregate group and never exposed as hidden bucket counts.
            if (!vehicles.TryGetValue(row.VehicleId, out var vehicle))
            {
                continue;
            }

            result.Add(new MarketPulseListing(
                vehicle.BodyType,
                vehicle.FuelType,
                Listing.SettlementCurrency,
                row.CreatedAt,
                row.PriceAmount,
                row.PriceVerified));
        }

        return result;
    }
}
