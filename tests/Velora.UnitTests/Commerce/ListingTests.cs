using Velora.BuildingBlocks.Domain;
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

    [Fact]
    public void Reference_price_may_omit_the_date_and_is_never_verified()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;

        // No verifier and no date: a reference price. It must be stored but never Verified.
        var result = listing.SetPrice(ReferencePrice(), clock);

        Assert.True(result.IsSuccess);
        Assert.NotNull(listing.Price);
        Assert.Equal(123_300m, listing.Price!.BasePrice);
        Assert.False(listing.Price.Verified);
        Assert.Null(listing.Price.VerifiedAt);
    }

    [Fact]
    public void Verified_price_without_a_date_is_rejected()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;

        // A verifier claims a verified price, so the observation date becomes mandatory.
        var priceWithoutDate = VerifiedPrice() with { UpdatedAt = null };

        Assert.Throws<DomainException>(() => listing.SetPrice(priceWithoutDate, clock));
    }

    [Fact]
    public void PublishAsReference_makes_a_reference_listing_public_but_not_active()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;
        listing.SetPrice(ReferencePrice(), clock);

        var result = listing.PublishAsReference(clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(ListingStatus.Reference, listing.Status);
        // Reference publication never satisfies the sale gates.
        Assert.False(listing.CheckActivation(databaseApplied: true).CanActivate);
        Assert.False(listing.Price!.Sellable);
    }

    [Fact]
    public void PublishAsReference_requires_a_price()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;

        var result = listing.PublishAsReference(clock);

        Assert.True(result.IsFailure);
        Assert.Equal("listing.price_required", result.Error.Code);
        Assert.Equal(ListingStatus.Draft, listing.Status);
    }

    [Fact]
    public void PublishAsReference_refuses_a_concept_listing()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("jaguar-type-00-concept-2026", ListingType.Concept, "USD", ["US"], clock).Value;

        var result = listing.PublishAsReference(clock);

        Assert.True(result.IsFailure);
        Assert.Equal("listing.concept_not_reference", result.Error.Code);
        Assert.Equal(ListingStatus.Draft, listing.Status);
    }

    [Fact]
    public void Price_change_request_does_not_apply_until_a_distinct_approver_accepts()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;
        var requesterId = Guid.NewGuid();

        var requested = listing.RequestPriceChange(
            VerifiedPrice("requester@example.com"),
            "requester@example.com",
            requesterId,
            variant: "Base",
            clock);

        Assert.True(requested.IsSuccess);
        Assert.Null(listing.Price);
        Assert.NotNull(listing.PendingPriceChange);
        Assert.Equal(1, listing.PendingPriceChange!.Revision);

        var selfApproved = listing.ApprovePriceChange(
            listing.PendingPriceChange.Id,
            1,
            "requester@example.com",
            requesterId,
            clock);
        Assert.True(selfApproved.IsFailure);
        Assert.Equal("listing.price_change.two_person_required", selfApproved.Error.Code);
        Assert.Null(listing.Price);

        var approved = listing.ApprovePriceChange(
            listing.PendingPriceChange.Id,
            1,
            "approver@example.com",
            Guid.NewGuid(),
            clock);
        Assert.True(approved.IsSuccess);
        Assert.Null(listing.PendingPriceChange);
        Assert.NotNull(listing.Price);
        Assert.Equal(123_300m, listing.Price!.BasePrice);
        Assert.Equal("requester@example.com", listing.Price.VerifiedBy);
    }

    [Fact]
    public void Price_change_revision_supersedes_older_proposals_and_reject_clears_pending()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("bmw-m5-g90-2026", ListingType.Sale, "USD", ["US"], clock).Value;
        listing.RequestPriceChange(VerifiedPrice("first@example.com"), "first@example.com", Guid.NewGuid(), null, clock);
        var changeId = listing.PendingPriceChange!.Id;

        listing.RequestPriceChange(
            VerifiedPrice("second@example.com") with { BasePrice = 130_000m },
            "second@example.com",
            Guid.NewGuid(),
            null,
            clock);
        Assert.Equal(2, listing.PendingPriceChange!.Revision);
        Assert.Equal(130_000m, listing.PendingPriceChange.BasePrice);

        var stale = listing.ApprovePriceChange(changeId, 1, "approver@example.com", Guid.NewGuid(), clock);
        Assert.True(stale.IsFailure);
        Assert.Equal("listing.price_change.stale", stale.Error.Code);
        Assert.Null(listing.Price);

        var rejected = listing.RejectPriceChange(changeId, 2, "approver@example.com", "source changed", clock);
        Assert.True(rejected.IsSuccess);
        Assert.Null(listing.PendingPriceChange);
        Assert.Null(listing.Price);

        var missing = listing.ApprovePriceChange(changeId, 2, "approver@example.com", Guid.NewGuid(), clock);
        Assert.True(missing.IsFailure);
        Assert.Equal("listing.price_change.none", missing.Error.Code);
    }

    [Fact]
    public void Concept_listing_cannot_request_a_price_change()
    {
        var clock = new FakeClock();
        var listing = Listing.Create("jaguar-type-00-concept-2026", ListingType.Concept, "USD", ["US"], clock).Value;

        var result = listing.RequestPriceChange(VerifiedPrice(), "finance@example.com", Guid.NewGuid(), null, clock);

        Assert.True(result.IsFailure);
        Assert.Equal("listing.concept_no_price", result.Error.Code);
        Assert.Null(listing.PendingPriceChange);
    }

    private static ListingPriceInput ReferencePrice() => new(
        BasePrice: 123_300m,
        MarketPrice: null,
        EstimatedLandedPrice: null,
        FinalPriceUsd: null,
        Currency: "USD",
        Source: "unit-test reference document; not verified",
        UpdatedAt: null,
        IsEstimated: false,
        Sellable: false,
        VerifiedBy: null);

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
