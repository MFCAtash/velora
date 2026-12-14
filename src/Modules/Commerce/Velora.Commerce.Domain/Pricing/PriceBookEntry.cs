using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Pricing;

/// <summary>
/// Append-only price history owned by the Pricing boundary. Entries are written
/// when a listing price is ingested so a later price change cannot rewrite the
/// audit trail.
/// </summary>
public sealed class PriceBookEntry : AggregateRoot<Guid>, IAuditable
{
    private PriceBookEntry()
    {
    }

    private PriceBookEntry(Guid id, string vehicleId, string? variant, DateTimeOffset recordedAt)
        : base(id)
    {
        VehicleId = vehicleId;
        Variant = variant;
        RecordedAt = recordedAt;
    }

    public string VehicleId { get; private set; } = string.Empty;

    public string? Variant { get; private set; }

    public string Currency { get; private set; } = "USD";

    public decimal? BasePrice { get; private set; }

    public decimal? MarketPrice { get; private set; }

    public decimal? EstimatedLandedPrice { get; private set; }

    public decimal? FinalPriceUsd { get; private set; }

    public bool IsEstimated { get; private set; }

    public bool Sellable { get; private set; }

    public bool Verified { get; private set; }

    public string? VerifiedBy { get; private set; }

    public string? Source { get; private set; }

    public DateTimeOffset? PriceUpdatedAt { get; private set; }

    public DateTimeOffset RecordedAt { get; private set; }

    public string CostsJson { get; private set; } = "[]";

    public string FxJson { get; private set; } = "{}";

    public static PriceBookEntry Create(
        string vehicleId,
        string? variant,
        decimal? basePrice,
        decimal? marketPrice,
        decimal? estimatedLandedPrice,
        decimal? finalPriceUsd,
        string? currency,
        bool isEstimated,
        bool sellable,
        bool verified,
        string? verifiedBy,
        string? source,
        DateTimeOffset? priceUpdatedAt,
        string? costsJson,
        string? fxJson,
        IClock clock)
    {
        if (string.IsNullOrWhiteSpace(vehicleId))
        {
            throw new DomainException("pricebook.vehicle_required", "A price book entry requires a vehicle id.");
        }

        return new PriceBookEntry(Guid.CreateVersion7(), vehicleId.Trim(), variant?.Trim(), clock.UtcNow)
        {
            Currency = string.IsNullOrWhiteSpace(currency) ? "USD" : currency.Trim().ToUpperInvariant(),
            BasePrice = basePrice,
            MarketPrice = marketPrice,
            EstimatedLandedPrice = estimatedLandedPrice,
            FinalPriceUsd = finalPriceUsd,
            IsEstimated = isEstimated,
            Sellable = sellable,
            Verified = verified,
            VerifiedBy = verifiedBy,
            Source = source,
            PriceUpdatedAt = priceUpdatedAt,
            CostsJson = string.IsNullOrWhiteSpace(costsJson) ? "[]" : costsJson,
            FxJson = string.IsNullOrWhiteSpace(fxJson) ? "{}" : fxJson,
        };
    }
}
