using Velora.Commerce.Domain.Listings;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Commerce;

public sealed class ListingTests
{
    private static readonly DateTimeOffset PriceUpdatedAt = new(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_ProducesDraftListing()
    {
        var clock = new FakeClock();
        var result = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US", "EU"], clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(ListingStatus.Draft, result.Value.Status);
        Assert.Equal("lst_bmw-m5-g90-2026", result.Value.Reference);
        Assert.Equal(["US", "EU"], result.Value.Markets);
    }

    [Fact]
    public void Concept_CannotCarrySalePrice()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("jaguar-type-00-concept-2026", ListingType.Concept, "USD", ["US"], clock).Value;

        var result = listing.SetPrice(VerifiedPrice(), clock);

        Assert.True(result.IsFailure);
        Assert.Equal("listing.concept_no_price", result.Error.Code);
    }

    [Fact]
    public void Price_IsNotVerifiedWithoutVerifier()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;

        var result = listing.SetPrice(VerifiedPrice(verifiedBy: null), clock);

        Assert.True(result.IsSuccess);
        Assert.False(listing.Price!.Verified);
        Assert.Null(listing.Price.VerifiedAt);
    }

    [Fact]
    public void Price_IsVerifiedWhenBaseMarketLandedSourceDateAndVerifierExist()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;

        var result = listing.SetPrice(VerifiedPrice(), clock);

        Assert.True(result.IsSuccess);
        Assert.True(listing.Price!.Verified);
        Assert.Equal(clock.UtcNow, listing.Price.VerifiedAt);
    }

    [Fact]
    public void Activation_IsBlockedByMissingImagesLegalAndDatabase()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;
        listing.SetPrice(VerifiedPrice(), clock);

        var check = listing.CheckActivation(databaseApplied: false);

        Assert.False(check.CanActivate);
        Assert.Contains(check.Reasons, reason => reason.Contains("images", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(check.Reasons, reason => reason.Contains("legal", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(check.Reasons, reason => reason.Contains("database", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void Activation_SucceedsWhenEveryGatePasses()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;
        listing.SetPrice(VerifiedPrice(), clock);
        listing.ReplaceImages(Images(8, verified: true), clock);
        listing.ApproveLegal("legal-reviewer", clock);

        var result = listing.Activate(databaseApplied: true, clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(ListingStatus.Active, listing.Status);
    }

    [Fact]
    public void Activation_RefusesUnverifiedImages()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;
        listing.SetPrice(VerifiedPrice(), clock);
        listing.ReplaceImages(Images(8, verified: false), clock);
        listing.ApproveLegal("legal-reviewer", clock);

        var result = listing.Activate(databaseApplied: true, clock);

        Assert.True(result.IsFailure);
        Assert.Equal("listing.not_ready", result.Error.Code);
        Assert.Equal(ListingStatus.Draft, listing.Status);
    }

    private static ListingPriceInput VerifiedPrice(string? verifiedBy = "price-reviewer") => new(
        BasePrice: 123_300m,
        MarketPrice: 128_000m,
        EstimatedLandedPrice: 128_100m,
        FinalPriceUsd: 128_100m,
        Currency: "USD",
        Source: "unit-test reference",
        UpdatedAt: PriceUpdatedAt,
        IsEstimated: true,
        Sellable: true,
        VerifiedBy: verifiedBy);

    private static IEnumerable<ListingImageInput> Images(int count, bool verified) =>
        Enumerable.Range(1, count).Select(index => new ListingImageInput(
            File: $"/media/raw/test-{index}.jpg",
            OriginalName: $"test-{index}.jpg",
            Angle: "unreviewed",
            Source: "user-supplied",
            License: "not-required",
            Verified: verified,
            VerifiedBy: verified ? "image-reviewer" : null));
}
