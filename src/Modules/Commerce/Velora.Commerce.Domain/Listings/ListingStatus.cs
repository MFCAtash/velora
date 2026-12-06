namespace Velora.Commerce.Domain.Listings;

/// <summary>Lifecycle of a sale listing. Only <see cref="Active"/> is publicly purchasable.</summary>
public enum ListingStatus
{
    Draft = 0,
    Active = 1,
    Paused = 2,
    Archived = 3,
}

/// <summary>Concept cars are catalogued but never sellable (Jaguar Type 00).</summary>
public enum ListingType
{
    Sale = 0,
    Concept = 1,
}
