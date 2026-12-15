namespace Velora.Catalog.Domain.Vehicles;

/// <summary>Editorial publication state of a catalog vehicle (B-05).</summary>
public enum PublicationStatus
{
    Draft = 0,
    InReview = 1,
    Published = 2,
    Rejected = 3,
    Archived = 4,
}
