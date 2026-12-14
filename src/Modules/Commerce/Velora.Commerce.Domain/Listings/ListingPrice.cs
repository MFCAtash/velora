using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Listings;

/// <summary>
/// The price snapshot attached to a listing. It deliberately separates the
/// reference base price, the observed market price and the estimated landed
/// price so a reference figure can never masquerade as a verified sale price.
/// </summary>
public sealed class ListingPrice : Entity<Guid>, IAuditable
{
    private ListingPrice()
    {
    }

    private ListingPrice(Guid id, Guid listingId)
        : base(id)
    {
        ListingId = listingId;
    }

    public Guid ListingId { get; private set; }

    public decimal? BasePrice { get; private set; }

    public decimal? MarketPrice { get; private set; }

    public decimal? EstimatedLandedPrice { get; private set; }

    public decimal? FinalPriceUsd { get; private set; }

    public string Currency { get; private set; } = "USD";

    public bool IsEstimated { get; private set; }

    public bool Sellable { get; private set; }

    public bool Verified { get; private set; }

    public string? VerifiedBy { get; private set; }

    public DateTimeOffset? VerifiedAt { get; private set; }

    public string? Source { get; private set; }

    public DateTimeOffset? UpdatedAt { get; private set; }

    public string? DestinationCountry { get; private set; }

    public decimal? FxRate { get; private set; }

    public string? FxFrom { get; private set; }

    public string? FxTo { get; private set; }

    public DateOnly? FxDate { get; private set; }

    /// <summary>JSON array of {type, amount, currency, isEstimated, source, updatedAt}.</summary>
    public string CostsJson { get; private set; } = "[]";

    /// <summary>JSON array with the per-variant breakdown.</summary>
    public string VariantsJson { get; private set; } = "[]";

    public bool IsComplete => BasePrice is not null && MarketPrice is not null && EstimatedLandedPrice is not null;

    public static ListingPrice Create(Guid listingId, ListingPriceInput input, IClock clock) =>
        new ListingPrice(Guid.CreateVersion7(), listingId).Apply(input, clock);

    public ListingPrice Update(ListingPriceInput input, IClock clock) => Apply(input, clock);

    private ListingPrice Apply(ListingPriceInput input, IClock clock)
    {
        var currency = (input.Currency ?? "USD").Trim().ToUpperInvariant();
        if (currency.Length != 3)
        {
            throw new DomainException("listing.price.currency_invalid", "Currency must be a 3-letter ISO code.");
        }

        EnsureNonNegative(input.BasePrice, "base price");
        EnsureNonNegative(input.MarketPrice, "market price");
        EnsureNonNegative(input.EstimatedLandedPrice, "estimated landed price");
        EnsureNonNegative(input.FinalPriceUsd, "final price");
        EnsureNonNegative(input.FxRate, "FX rate");

        var hasAnyPrice = input.BasePrice is not null
            || input.MarketPrice is not null
            || input.EstimatedLandedPrice is not null;

        if (hasAnyPrice && string.IsNullOrWhiteSpace(input.Source))
        {
            throw new DomainException("listing.price.source_required", "A price requires a source.");
        }

        // A price that claims to be verified must name when it was observed. An
        // unverified reference price carries its provenance in `Source` instead, so it
        // may omit the date (it can never be Verified without one, see below).
        if (hasAnyPrice && input.UpdatedAt is null && !string.IsNullOrWhiteSpace(input.VerifiedBy))
        {
            throw new DomainException(
                "listing.price.updated_at_required",
                "A verified price requires an updated-at timestamp.");
        }

        if (input.FxRate is not null
            && (string.IsNullOrWhiteSpace(input.FxFrom)
                || string.IsNullOrWhiteSpace(input.FxTo)
                || input.FxDate is null))
        {
            throw new DomainException(
                "listing.price.fx_incomplete",
                "FX rate, source currency, target currency and FX date must be supplied together.");
        }

        BasePrice = input.BasePrice;
        MarketPrice = input.MarketPrice;
        EstimatedLandedPrice = input.EstimatedLandedPrice;
        FinalPriceUsd = input.FinalPriceUsd;
        Currency = currency;
        IsEstimated = input.IsEstimated;
        Sellable = input.Sellable;
        Source = input.Source?.Trim();
        UpdatedAt = input.UpdatedAt;
        DestinationCountry = string.IsNullOrWhiteSpace(input.DestinationCountry)
            ? null
            : input.DestinationCountry.Trim().ToUpperInvariant();
        FxRate = input.FxRate;
        FxFrom = input.FxFrom?.Trim().ToUpperInvariant();
        FxTo = input.FxTo?.Trim().ToUpperInvariant();
        FxDate = input.FxDate;
        CostsJson = string.IsNullOrWhiteSpace(input.CostsJson) ? "[]" : input.CostsJson;
        VariantsJson = string.IsNullOrWhiteSpace(input.VariantsJson) ? "[]" : input.VariantsJson;

        var verified = IsComplete
            && !string.IsNullOrWhiteSpace(Source)
            && UpdatedAt is not null
            && !string.IsNullOrWhiteSpace(input.VerifiedBy);

        Verified = verified;
        VerifiedBy = verified ? input.VerifiedBy!.Trim() : null;
        VerifiedAt = verified ? clock.UtcNow : null;

        return this;
    }

    private static void EnsureNonNegative(decimal? value, string label)
    {
        if (value is < 0)
        {
            throw new DomainException("listing.price.negative", $"The {label} cannot be negative.");
        }
    }
}

/// <summary>Input for creating or replacing a listing price.</summary>
public sealed record ListingPriceInput(
    decimal? BasePrice,
    decimal? MarketPrice,
    decimal? EstimatedLandedPrice,
    decimal? FinalPriceUsd,
    string Currency,
    string? Source,
    DateTimeOffset? UpdatedAt,
    bool IsEstimated,
    bool Sellable,
    string? VerifiedBy,
    string? DestinationCountry = null,
    decimal? FxRate = null,
    string? FxFrom = null,
    string? FxTo = null,
    DateOnly? FxDate = null,
    string? CostsJson = null,
    string? VariantsJson = null);
