namespace Velora.Commerce.Domain.Listings;

/// <summary>
/// Lifecycle of a sale listing. Only <see cref="Active"/> is publicly purchasable;
/// <see cref="Reference"/> is publicly visible but never purchasable.
/// </summary>
public enum ListingStatus
{
    Draft = 0,
    Active = 1,
    Paused = 2,
    Archived = 3,

    /// <summary>
    /// Publicly visible reference listing. The price is an unverified, reference-only
    /// indication (see <see cref="ListingPrice.Verified"/>) and the listing is never
    /// purchasable. This is deliberately distinct from <see cref="Active"/>, the legally
    /// cleared sellable state that <see cref="Listing.Activate"/> gates behind the
    /// verification gates.
    /// </summary>
    Reference = 4,
}

/// <summary>Concept cars are catalogued but never sellable (Jaguar Type 00).</summary>
public enum ListingType
{
    Sale = 0,
    Concept = 1,
}
