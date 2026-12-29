namespace Velora.Commerce.Domain.SellerSubmissions;

/// <summary>
/// Lifecycle of a seller-submitted vehicle offer (I-20). It is deliberately separate from
/// <see cref="Listings.Listing"/>: per ADR-006 a Commerce listing never stores VIN or inventory
/// data, and approving a seller submission never creates or publishes a public listing.
/// </summary>
public enum SellerSubmissionStatus
{
    Draft = 0,
    Submitted = 1,
    InReview = 2,
    ChangesRequested = 3,
    Approved = 4,
    Rejected = 5,
    Withdrawn = 6,
}

/// <summary>Allowed photo checklist slots for seller uploads (mirrored by the web client).</summary>
public static class SellerSubmissionPhotoSlots
{
    public static readonly IReadOnlyList<string> All =
    [
        "front",
        "rear",
        "side",
        "interior",
        "dashboard",
        "other",
    ];

    private static readonly HashSet<string> Allowed = new(All, StringComparer.OrdinalIgnoreCase);

    public static bool IsValid(string? slot) => slot is not null && Allowed.Contains(slot.Trim());

    public static string Normalize(string? slot) =>
        slot is null ? "other" : slot.Trim().ToLowerInvariant();
}
