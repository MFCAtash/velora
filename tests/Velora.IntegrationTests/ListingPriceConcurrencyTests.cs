using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>Pinpoint ListingPrice create-vs-update persistence against real PostgreSQL.</summary>
[DatabaseReset]
public sealed class ListingPriceConcurrencyTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(ListingPriceConcurrencyTests));

    [DatabaseFact]
    public async Task SetPrice_on_listing_without_price_inserts_ListingPrice()
    {
        string vehicleId = $"price-{Guid.NewGuid():N}";
        Guid listingId;

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();
            var created = Listing.Create(vehicleId, ListingType.Sale, "USD", ["US"], clock);
            Assert.True(created.IsSuccess, created.Error?.Message);
            db.Listings.Add(created.Value);
            await db.SaveChangesAsync();
            listingId = created.Value.Id;
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();
            var unitOfWork = new CommerceUnitOfWork(db);

            var listing = await db.Listings.Include(x => x.Price).SingleAsync(x => x.Id == listingId);
            Assert.Null(listing.Price);

            var result = listing.SetPrice(ValidPrice(clock.UtcNow), clock);
            Assert.True(result.IsSuccess, result.Error?.Message);

            await unitOfWork.SaveChangesAsync();
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var price = await db.Set<ListingPrice>().SingleAsync(x => x.ListingId == listingId);
            Assert.True(price.Verified);
            Assert.Equal("finance@example.com", price.VerifiedBy);
        }
    }

    [DatabaseFact]
    public async Task SetPrice_on_listing_with_existing_price_updates_ListingPrice_without_concurrency()
    {
        string vehicleId = $"price-{Guid.NewGuid():N}";
        Guid listingId;

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();
            var created = Listing.Create(vehicleId, ListingType.Sale, "USD", ["US"], clock);
            Assert.True(created.IsSuccess, created.Error?.Message);
            db.Listings.Add(created.Value);
            await db.SaveChangesAsync();
            listingId = created.Value.Id;

            var unitOfWork = new CommerceUnitOfWork(db);
            created.Value.SetPrice(ValidPrice(clock.UtcNow), clock);
            await unitOfWork.SaveChangesAsync();
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();
            var unitOfWork = new CommerceUnitOfWork(db);

            var listing = await db.Listings.Include(x => x.Price).SingleAsync(x => x.Id == listingId);
            Assert.NotNull(listing.Price);

            var originalPriceId = listing.Price!.Id;
            var result = listing.SetPrice(ValidPrice(clock.UtcNow) with { BasePrice = 105_000m }, clock);
            Assert.True(result.IsSuccess, result.Error?.Message);

            await unitOfWork.SaveChangesAsync();

            var price = await db.Set<ListingPrice>().AsNoTracking().SingleAsync(x => x.ListingId == listingId);
            Assert.Equal(originalPriceId, price.Id);
            Assert.Equal(105_000m, price.BasePrice);
        }
    }

    private static ListingPriceInput ValidPrice(DateTimeOffset now) =>
        new(
            BasePrice: 100_000m,
            MarketPrice: 110_000m,
            EstimatedLandedPrice: 120_000m,
            FinalPriceUsd: 120_000m,
            Currency: "USD",
            Source: "integration-test",
            UpdatedAt: now,
            IsEstimated: false,
            Sellable: true,
            VerifiedBy: "finance@example.com");

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
