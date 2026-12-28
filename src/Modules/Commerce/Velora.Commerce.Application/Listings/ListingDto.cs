using System.Text.Json;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Application.Listings;

/// <summary>Read model returned by the Commerce API. Money is always labelled with a currency.</summary>
public sealed record ListingDto(
    Guid Id,
    string Reference,
    string VehicleId,
    string Type,
    string Status,
    bool Concept,
    bool Sellable,
    string Currency,
    IReadOnlyList<string> Markets,
    ListingPriceDto? Price,
    IReadOnlyList<ListingImageDto> Images,
    bool LegalApproved,
    string? LegalApprovedBy,
    DateTimeOffset? LegalApprovedAt,
    ActivationDto Activation,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string BrandName = "",
    string ModelName = "",
    int? ModelYear = null,
    ListingPriceChangeDto? PendingPriceChange = null)
{
    /// <summary>Commerce never duplicates Catalog data; `BrandName`/`ModelName`/`ModelYear` are joined
    /// from a Catalog vehicle via <see cref="IVehicleInfoLookup"/>, never invented. Empty when no match.</summary>
    public static ListingDto WithVehicleInfo(ListingDto listing, VehicleInfo? vehicle) =>
        vehicle is null
            ? listing
            : listing with
            {
                BrandName = vehicle.BrandName,
                ModelName = vehicle.ModelName,
                ModelYear = vehicle.ModelYear,
            };

    public static ListingDto FromDomain(Listing listing, bool databaseApplied)
    {
        var check = listing.CheckActivation(databaseApplied);
        return new ListingDto(
            listing.Id,
            listing.Reference,
            listing.VehicleId,
            listing.Type.ToString(),
            listing.Status.ToString(),
            listing.Concept,
            listing.Price?.Sellable == true && !listing.Concept,
            listing.Currency,
            listing.Markets.ToList(),
            listing.Price is null ? null : ListingPriceDto.FromDomain(listing.Price),
            listing.Images.Select(ListingImageDto.FromDomain).ToList(),
            listing.LegalApproved,
            listing.LegalApprovedBy,
            listing.LegalApprovedAt,
            new ActivationDto(check.CanActivate, check.Reasons),
            listing.CreatedAt,
            listing.UpdatedAt,
            string.Empty,
            string.Empty,
            null,
            listing.PendingPriceChange is null
                ? null
                : ListingPriceChangeDto.FromDomain(listing.PendingPriceChange));
    }
}

/// <summary>
/// A staged price proposal. <see cref="Revision"/> must be sent back with approve/reject so a
/// reviewer can never apply a different proposal than the one they inspected.
/// </summary>
public sealed record ListingPriceChangeDto(
    Guid Id,
    int Revision,
    string RequestedBy,
    Guid? RequestedByUserId,
    DateTimeOffset RequestedAt,
    ListingPriceDto ProposedPrice)
{
    public static ListingPriceChangeDto FromDomain(ListingPriceChange change) => new(
        change.Id,
        change.Revision,
        change.RequestedBy,
        change.RequestedByUserId,
        change.RequestedAt,
        ListingPriceDto.FromChange(change));
}

public sealed record ListingPriceDto(
    decimal? Amount,
    decimal? BasePrice,
    decimal? MarketPrice,
    decimal? EstimatedLandedPrice,
    decimal? FinalPriceUsd,
    string Currency,
    bool Verified,
    string? VerifiedBy,
    DateTimeOffset? VerifiedAt,
    string? Source,
    DateTimeOffset? UpdatedAt,
    bool IsEstimated,
    bool Sellable,
    string? DestinationCountry,
    decimal? FxRate,
    string? FxFrom,
    string? FxTo,
    DateOnly? FxDate,
    JsonElement Costs,
    JsonElement Variants)
{
    public static ListingPriceDto FromDomain(ListingPrice price) => new(
        price.FinalPriceUsd ?? price.EstimatedLandedPrice ?? price.MarketPrice ?? price.BasePrice,
        price.BasePrice,
        price.MarketPrice,
        price.EstimatedLandedPrice,
        price.FinalPriceUsd,
        price.Currency,
        price.Verified,
        price.VerifiedBy,
        price.VerifiedAt,
        price.Source,
        price.UpdatedAt,
        price.IsEstimated,
        price.Sellable,
        price.DestinationCountry,
        price.FxRate,
        price.FxFrom,
        price.FxTo,
        price.FxDate,
        ParseJson(price.CostsJson),
        ParseJson(price.VariantsJson));

    public static ListingPriceDto FromChange(ListingPriceChange change) => new(
        change.FinalPriceUsd ?? change.EstimatedLandedPrice ?? change.MarketPrice ?? change.BasePrice,
        change.BasePrice,
        change.MarketPrice,
        change.EstimatedLandedPrice,
        change.FinalPriceUsd,
        change.Currency,
        change.Verified,
        change.VerifiedBy,
        change.VerifiedAt,
        change.Source,
        change.UpdatedAt,
        change.IsEstimated,
        change.Sellable,
        change.DestinationCountry,
        change.FxRate,
        change.FxFrom,
        change.FxTo,
        change.FxDate,
        ParseJson(change.CostsJson),
        ParseJson(change.VariantsJson));

    private static JsonElement ParseJson(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return JsonDocument.Parse("[]").RootElement.Clone();
        }

        try
        {
            return JsonDocument.Parse(json).RootElement.Clone();
        }
        catch (JsonException)
        {
            return JsonDocument.Parse("[]").RootElement.Clone();
        }
    }
}

public sealed record ListingImageDto(
    string File,
    string OriginalName,
    string Angle,
    string Source,
    string License,
    bool Verified,
    string? VerifiedBy)
{
    public static ListingImageDto FromDomain(ListingImage image) => new(
        image.File,
        image.OriginalName,
        image.Angle,
        image.Source,
        image.License,
        image.Verified,
        image.VerifiedBy);
}

public sealed record ActivationDto(bool CanActivate, IReadOnlyList<string> Reasons);
