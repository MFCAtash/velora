using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Decision;

/// <summary>
/// One public listing projection for the market pulse aggregate (ADR-037). It carries only the
/// dimensions needed for grouping (body/fuel from Catalog reference data), the price snapshot
/// summary and the listing creation date; listing ids, seller data, VIN and inventory are never
/// read or returned.
/// </summary>
public sealed record MarketPulseListing(
    string BodyType,
    string FuelType,
    string Currency,
    DateTimeOffset CreatedAt,
    decimal? PriceAmount,
    bool PriceVerified);

/// <summary>
/// Read-only host join (Commerce listings/prices + Catalog vehicle body/fuel) for the public
/// market pulse. Catalog does not reference Commerce; the host overrides the empty default with
/// a read-only Commerce-backed source.
/// </summary>
public interface IMarketPulseDataSource
{
    /// <summary>Returns only public non-concept listings in the settlement currency.</summary>
    Task<IReadOnlyList<MarketPulseListing>> GetPublicListingsAsync(CancellationToken cancellationToken = default);
}

/// <summary>Empty default used when Commerce is not composed with Catalog.</summary>
public sealed class NullMarketPulseDataSource : IMarketPulseDataSource
{
    public Task<IReadOnlyList<MarketPulseListing>> GetPublicListingsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<MarketPulseListing>>([]);
}

public sealed record MarketPulseSegmentDto(
    string Dimension,
    string Key,
    int SampleSize,
    int? VerifiedPriceSample,
    decimal? MedianPrice,
    string Currency,
    decimal? MedianListingAgeDays,
    string ListingAgeBasis,
    decimal? WeeklyChangePct,
    IReadOnlyList<decimal> Sparkline,
    string PriceBasis,
    IReadOnlyList<string> Missing);

public sealed record MarketPulseDto(
    DateTimeOffset AsOf,
    string Basis,
    string CalculationVersion,
    string Source,
    int MinimumSample,
    string Currency,
    bool HasSufficientData,
    IReadOnlyList<MarketPulseSegmentDto> Segments,
    IReadOnlyList<string> Missing);

public sealed record GetMarketPulseQuery : IQuery<Result<MarketPulseDto>>;

public sealed class GetMarketPulseHandler(IMarketPulseDataSource dataSource, IClock clock)
    : IQueryHandler<GetMarketPulseQuery, Result<MarketPulseDto>>
{
    public async Task<Result<MarketPulseDto>> HandleAsync(
        GetMarketPulseQuery query,
        CancellationToken cancellationToken = default)
    {
        var listings = await dataSource.GetPublicListingsAsync(cancellationToken);
        return Result.Success(MarketPulseCalculator.Compute(listings, clock.UtcNow));
    }
}

/// <summary>
/// Pure, deterministic public market pulse with k=10 suppression (ADR-037). Groups below the
/// threshold are never returned, no total or hidden count is exposed, and complementary
/// suppression hides the smallest publishable group whenever exactly one group is suppressed so
/// subtraction can never isolate a small sample. Missing prices/history stay null with explicit
/// missing markers instead of zero or estimates.
/// </summary>
public static class MarketPulseCalculator
{
    public const int MinimumSample = 10;
    public const string CalculationVersion = "market-pulse@1";
    public const string Basis =
        "public-non-concept-listings-active-or-reference; price=verified-amount; listing-age=created-at";
    public const string Source = "commerce.listings+commerce.listing_prices+catalog.vehicles";
    public const string SettlementCurrency = "USD";
    private const string UnknownKey = "Unknown";

    public static MarketPulseDto Compute(IReadOnlyList<MarketPulseListing>? listings, DateTimeOffset asOf)
    {
        var rows = (listings ?? []).Where(listing => listing is not null).ToArray();
        var segments = new List<MarketPulseSegmentDto>();
        var suppressedAny = false;
        var dimensions = new (string Name, Func<MarketPulseListing, string> Key)[]
        {
            ("bodyType", listing => listing.BodyType),
            ("fuelType", listing => listing.FuelType),
        };

        foreach (var (dimension, selector) in dimensions)
        {
            var candidates = rows
                .GroupBy(listing => NormalizeKey(selector(listing)), StringComparer.Ordinal)
                .Select(group => BuildSegment(dimension, group.Key, group.ToArray(), asOf))
                .OrderBy(segment => segment.Key, StringComparer.Ordinal)
                .ToList();
            var publishable = candidates.Where(segment => segment.SampleSize >= MinimumSample).ToList();
            var suppressedCount = candidates.Count - publishable.Count;
            if (suppressedCount > 0)
            {
                suppressedAny = true;
            }

            if (suppressedCount == 1 && publishable.Count > 0)
            {
                // Complementary suppression: with exactly one small group hidden, hide the
                // smallest publishable group too so at least two groups are withheld and the
                // small group cannot be recovered by subtracting published cells from a total.
                var secondary = publishable
                    .OrderBy(segment => segment.SampleSize)
                    .ThenBy(segment => segment.Key, StringComparer.Ordinal)
                    .First();
                publishable.Remove(secondary);
            }

            segments.AddRange(publishable);
        }

        var hasSufficientData = segments.Count > 0;
        var missing = new List<string>();
        if (!hasSufficientData)
        {
            missing.Add("insufficient_data");
        }

        if (!segments.Any(segment => segment.MedianPrice is not null))
        {
            missing.Add("verified_price");
        }

        if (suppressedAny)
        {
            missing.Add("suppressed_small_samples");
        }

        missing.Add("weekly_change_history");

        return new MarketPulseDto(
            asOf,
            Basis,
            CalculationVersion,
            Source,
            MinimumSample,
            SettlementCurrency,
            hasSufficientData,
            segments,
            missing);
    }

    private static MarketPulseSegmentDto BuildSegment(
        string dimension,
        string key,
        MarketPulseListing[] rows,
        DateTimeOffset asOf)
    {
        var verifiedPrices = rows
            .Where(listing => listing.PriceVerified
                && listing.PriceAmount is not null
                && string.Equals(listing.Currency?.Trim(), SettlementCurrency, StringComparison.OrdinalIgnoreCase))
            .Select(listing => listing.PriceAmount!.Value)
            .OrderBy(amount => amount)
            .ToArray();
        var hasVerifiedPriceMedian = verifiedPrices.Length >= MinimumSample;
        var ages = rows
            .Select(listing => (decimal)Math.Max(0d, (asOf - listing.CreatedAt).TotalDays))
            .OrderBy(days => days)
            .ToArray();
        var missing = new List<string>();
        if (!hasVerifiedPriceMedian)
        {
            missing.Add("verified_price");
        }

        missing.Add("weekly_change_history");

        return new MarketPulseSegmentDto(
            dimension,
            key,
            rows.Length,
            hasVerifiedPriceMedian ? verifiedPrices.Length : null,
            hasVerifiedPriceMedian ? Median(verifiedPrices) : null,
            SettlementCurrency,
            Math.Round(Median(ages), 1, MidpointRounding.AwayFromZero),
            "listing_created_at",
            null,
            [],
            "verified_listing_price",
            missing);
    }

    private static string NormalizeKey(string? value)
    {
        var trimmed = value?.Trim();
        return string.IsNullOrEmpty(trimmed) ? UnknownKey : trimmed;
    }

    private static decimal Median(decimal[] sorted)
    {
        var middle = sorted.Length / 2;
        return sorted.Length % 2 == 1
            ? sorted[middle]
            : (sorted[middle - 1] + sorted[middle]) / 2m;
    }
}
