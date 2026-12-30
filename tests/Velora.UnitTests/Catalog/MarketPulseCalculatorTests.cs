using Velora.Catalog.Application.Decision;

namespace Velora.UnitTests.Catalog;

public sealed class MarketPulseCalculatorTests
{
    private static readonly DateTimeOffset AsOf = new(2026, 12, 30, 12, 0, 0, TimeSpan.Zero);

    private static MarketPulseListing Listing(
        string bodyType,
        string fuelType,
        decimal? price,
        bool verified,
        DateTimeOffset? createdAt = null,
        string currency = "USD") =>
        new(
            bodyType,
            fuelType,
            currency,
            createdAt ?? AsOf.AddDays(-10),
            price,
            verified);

    private static MarketPulseListing[] Repeat(
        int count,
        string bodyType,
        string fuelType,
        Func<int, MarketPulseListing> factory)
    {
        return Enumerable.Range(0, count).Select(factory).ToArray();
    }

    [Fact]
    public void Groups_below_k_are_suppressed_and_report_insufficient_data_explicitly()
    {
        var listings = Repeat(9, "SUV", "Petrol", index => Listing("SUV", "Petrol", 50_000 + index, verified: true));
        var result = MarketPulseCalculator.Compute(listings, AsOf);

        Assert.False(result.HasSufficientData);
        Assert.Empty(result.Segments);
        Assert.Equal(10, result.MinimumSample);
        Assert.Equal("market-pulse@1", result.CalculationVersion);
        Assert.Equal("USD", result.Currency);
        Assert.Contains("insufficient_data", result.Missing);
        Assert.Contains("suppressed_small_samples", result.Missing);
        Assert.Contains("weekly_change_history", result.Missing);
        Assert.Contains("verified_price", result.Missing);
        // No hidden counts or totals exist on the contract.
        Assert.DoesNotContain(typeof(MarketPulseDto).GetProperties(), property =>
            property.Name.Contains("Total", StringComparison.OrdinalIgnoreCase)
            || property.Name.Contains("Hidden", StringComparison.OrdinalIgnoreCase)
            || property.Name.Contains("SuppressedCount", StringComparison.OrdinalIgnoreCase));
        Assert.DoesNotContain(typeof(MarketPulseSegmentDto).GetProperties(), property =>
            property.Name.Contains("Total", StringComparison.OrdinalIgnoreCase)
            || property.Name.Contains("Hidden", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void Empty_input_stays_insufficient_without_zero_or_estimate()
    {
        var result = MarketPulseCalculator.Compute([], AsOf);

        Assert.False(result.HasSufficientData);
        Assert.Empty(result.Segments);
        Assert.Contains("insufficient_data", result.Missing);
        Assert.DoesNotContain("suppressed_small_samples", result.Missing);
        Assert.Contains("weekly_change_history", result.Missing);
        Assert.Equal(AsOf, result.AsOf);
        Assert.False(string.IsNullOrWhiteSpace(result.Basis));
        Assert.False(string.IsNullOrWhiteSpace(result.Source));
    }

    [Fact]
    public void Median_price_needs_ten_verified_prices_and_other_segments_report_verified_price_missing()
    {
        // 12 SUV Petrol: 10 verified prices 100,000..100,009 plus 2 unverified listings.
        var suvPetrol = Repeat(12, "SUV", "Petrol", index => Listing(
            "SUV",
            "Petrol",
            index < 10 ? 100_000 + index : 130_000,
            verified: index < 10));
        // 10 Sedan Electric listings without verified prices.
        var sedanElectric = Repeat(10, "Sedan", "Electric", index => Listing(
            "Sedan",
            "Electric",
            60_000 + index,
            verified: false));
        var result = MarketPulseCalculator.Compute([.. suvPetrol, .. sedanElectric], AsOf);

        Assert.True(result.HasSufficientData);
        Assert.Equal(4, result.Segments.Count);
        Assert.DoesNotContain("insufficient_data", result.Missing);
        Assert.DoesNotContain("suppressed_small_samples", result.Missing);
        Assert.Contains("weekly_change_history", result.Missing);

        var suv = Assert.Single(result.Segments, segment => segment.Dimension == "bodyType" && segment.Key == "SUV");
        Assert.Equal(12, suv.SampleSize);
        Assert.Equal(10, suv.VerifiedPriceSample);
        Assert.Equal(100_004.5m, suv.MedianPrice);
        Assert.Equal("USD", suv.Currency);
        Assert.Equal("verified_listing_price", suv.PriceBasis);
        Assert.Equal("listing_created_at", suv.ListingAgeBasis);
        Assert.Null(suv.WeeklyChangePct);
        Assert.Empty(suv.Sparkline);
        Assert.DoesNotContain("verified_price", suv.Missing);
        Assert.Contains("weekly_change_history", suv.Missing);

        var sedan = Assert.Single(result.Segments, segment => segment.Dimension == "bodyType" && segment.Key == "Sedan");
        Assert.Equal(10, sedan.SampleSize);
        Assert.Null(sedan.VerifiedPriceSample);
        Assert.Null(sedan.MedianPrice);
        Assert.Contains("verified_price", sedan.Missing);
        Assert.Contains("weekly_change_history", sedan.Missing);
        Assert.Null(sedan.WeeklyChangePct);
        Assert.Empty(sedan.Sparkline);

        var electric = Assert.Single(result.Segments, segment => segment.Dimension == "fuelType" && segment.Key == "Electric");
        Assert.Equal(10, electric.SampleSize);
        Assert.Null(electric.MedianPrice);
        Assert.Contains("verified_price", electric.Missing);

        var petrol = Assert.Single(result.Segments, segment => segment.Dimension == "fuelType" && segment.Key == "Petrol");
        Assert.Equal(12, petrol.SampleSize);
        Assert.Equal(10, petrol.VerifiedPriceSample);
        Assert.Equal(100_004.5m, petrol.MedianPrice);
    }

    [Fact]
    public void Complementary_suppression_hides_the_smallest_publishable_group_when_exactly_one_group_is_small()
    {
        var listings = new List<MarketPulseListing>();
        listings.AddRange(Repeat(12, "SUV", "Petrol", index => Listing("SUV", "Petrol", 50_000 + index, verified: true)));
        listings.AddRange(Repeat(11, "Sedan", "Petrol", index => Listing("Sedan", "Petrol", 40_000 + index, verified: true)));
        listings.AddRange(Repeat(3, "Coupe", "Petrol", index => Listing("Coupe", "Petrol", 70_000 + index, verified: true)));

        var result = MarketPulseCalculator.Compute(listings, AsOf);

        Assert.True(result.HasSufficientData);
        Assert.Contains("suppressed_small_samples", result.Missing);
        // Body: exactly one small group (Coupe=3), so the smallest publishable body group (Sedan=11)
        // is hidden as well; only SUV remains and neither hidden group size/count is exposed.
        var bodySegments = result.Segments.Where(segment => segment.Dimension == "bodyType").ToArray();
        var suv = Assert.Single(bodySegments);
        Assert.Equal("SUV", suv.Key);
        Assert.Equal(12, suv.SampleSize);
        Assert.DoesNotContain(result.Segments, segment => segment.Key == "Sedan" || segment.Key == "Coupe");
        // Fuel: Petrol is the only fuel group and has no suppressed sibling, so it stays published.
        var petrol = Assert.Single(result.Segments, segment => segment.Dimension == "fuelType");
        Assert.Equal("Petrol", petrol.Key);
        Assert.Equal(26, petrol.SampleSize);
    }

    [Fact]
    public void Two_or_more_primary_suppressions_do_not_require_secondary_suppression()
    {
        var listings = new List<MarketPulseListing>();
        listings.AddRange(Repeat(12, "SUV", "Petrol", index => Listing("SUV", "Petrol", 50_000 + index, verified: false)));
        listings.AddRange(Repeat(10, "Sedan", "Petrol", index => Listing("Sedan", "Petrol", 40_000 + index, verified: false)));
        listings.AddRange(Repeat(2, "Coupe", "Petrol", index => Listing("Coupe", "Petrol", 70_000 + index, verified: false)));
        listings.AddRange(Repeat(1, "Convertible", "Petrol", index => Listing("Convertible", "Petrol", 90_000 + index, verified: false)));

        var result = MarketPulseCalculator.Compute(listings, AsOf);

        var bodyKeys = result.Segments
            .Where(segment => segment.Dimension == "bodyType")
            .Select(segment => segment.Key)
            .OrderBy(key => key, StringComparer.Ordinal)
            .ToArray();
        Assert.Equal(["SUV", "Sedan"], bodyKeys);
        Assert.Contains("suppressed_small_samples", result.Missing);
    }

    [Fact]
    public void Listing_age_is_median_days_since_created_at_and_history_stays_null_without_sparkline()
    {
        var listings = Repeat(10, "SUV", "Petrol", index => Listing(
            "SUV",
            "Petrol",
            50_000 + index,
            verified: true,
            createdAt: AsOf.AddDays(-(index + 1))));
        var result = MarketPulseCalculator.Compute(listings, AsOf);

        var suv = Assert.Single(result.Segments, segment => segment.Dimension == "bodyType");
        Assert.Equal(5.5m, suv.MedianListingAgeDays);
        Assert.Equal("listing_created_at", suv.ListingAgeBasis);
        Assert.Null(suv.WeeklyChangePct);
        Assert.Empty(suv.Sparkline);
        Assert.Contains("weekly_change_history", suv.Missing);
        Assert.Contains("weekly_change_history", result.Missing);
    }

    [Fact]
    public void Non_settlement_currency_prices_are_not_counted_as_verified_prices()
    {
        var listings = Repeat(10, "SUV", "Petrol", index => Listing(
            "SUV",
            "Petrol",
            50_000 + index,
            verified: true,
            currency: "EUR"));
        var result = MarketPulseCalculator.Compute(listings, AsOf);

        var suv = Assert.Single(result.Segments, segment => segment.Dimension == "bodyType");
        Assert.Equal(10, suv.SampleSize);
        Assert.Null(suv.VerifiedPriceSample);
        Assert.Null(suv.MedianPrice);
        Assert.Contains("verified_price", suv.Missing);
        Assert.Contains("verified_price", result.Missing);
    }
}
