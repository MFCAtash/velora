using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Listings;

/// <summary>
/// Snapshot of a proposed listing price awaiting two-person approval. At most one proposal
/// exists per listing; a repeated request revises it in place and increments <see cref="Revision"/>
/// so a reviewer can only approve or reject the exact version they were shown.
/// </summary>
public sealed class ListingPriceChange : Entity<Guid>, IAuditable
{
    private ListingPriceChange()
    {
    }

    private ListingPriceChange(Guid id, Guid listingId, DateTimeOffset requestedAt)
        : base(id)
    {
        ListingId = listingId;
        Revision = 1;
        RequestedAt = requestedAt;
    }

    public Guid ListingId { get; private set; }

    public int Revision { get; private set; }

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

    public string CostsJson { get; private set; } = "[]";

    public string VariantsJson { get; private set; } = "[]";

    public string? Variant { get; private set; }

    public string RequestedBy { get; private set; } = string.Empty;

    public Guid? RequestedByUserId { get; private set; }

    public DateTimeOffset RequestedAt { get; private set; }

    public static ListingPriceChange Create(
        Guid listingId,
        ListingPrice proposed,
        string requestedBy,
        Guid? requestedByUserId,
        string? variant,
        IClock clock)
    {
        var change = new ListingPriceChange(Guid.CreateVersion7(), listingId, clock.UtcNow);
        change.CopyFrom(proposed, requestedBy, requestedByUserId, variant);
        return change;
    }

    public void Revise(
        ListingPrice proposed,
        string requestedBy,
        Guid? requestedByUserId,
        string? variant,
        IClock clock)
    {
        Revision++;
        RequestedAt = clock.UtcNow;
        CopyFrom(proposed, requestedBy, requestedByUserId, variant);
    }

    public ListingPriceInput ToInput() => new(
        BasePrice,
        MarketPrice,
        EstimatedLandedPrice,
        FinalPriceUsd,
        Currency,
        Source,
        UpdatedAt,
        IsEstimated,
        Sellable,
        VerifiedBy,
        DestinationCountry,
        FxRate,
        FxFrom,
        FxTo,
        FxDate,
        CostsJson,
        VariantsJson);

    private void CopyFrom(
        ListingPrice proposed,
        string requestedBy,
        Guid? requestedByUserId,
        string? variant)
    {
        BasePrice = proposed.BasePrice;
        MarketPrice = proposed.MarketPrice;
        EstimatedLandedPrice = proposed.EstimatedLandedPrice;
        FinalPriceUsd = proposed.FinalPriceUsd;
        Currency = proposed.Currency;
        IsEstimated = proposed.IsEstimated;
        Sellable = proposed.Sellable;
        Verified = proposed.Verified;
        VerifiedBy = proposed.VerifiedBy;
        VerifiedAt = proposed.VerifiedAt;
        Source = proposed.Source;
        UpdatedAt = proposed.UpdatedAt;
        DestinationCountry = proposed.DestinationCountry;
        FxRate = proposed.FxRate;
        FxFrom = proposed.FxFrom;
        FxTo = proposed.FxTo;
        FxDate = proposed.FxDate;
        CostsJson = proposed.CostsJson;
        VariantsJson = proposed.VariantsJson;
        Variant = string.IsNullOrWhiteSpace(variant) ? null : variant.Trim();
        RequestedBy = requestedBy.Trim();
        RequestedByUserId = requestedByUserId;
    }
}
