using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Listings.Events;

public sealed record ListingCreated(
    Guid ListingId,
    string VehicleId,
    ListingType Type,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record ListingPriceChanged(
    Guid ListingId,
    string VehicleId,
    bool Verified,
    decimal? BasePrice,
    decimal? MarketPrice,
    decimal? EstimatedLandedPrice,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record ListingPriceChangeRequested(
    Guid ListingId,
    string VehicleId,
    Guid ChangeId,
    int Revision,
    string RequestedBy,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record ListingPriceChangeApproved(
    Guid ListingId,
    string VehicleId,
    Guid ChangeId,
    string RequestedBy,
    string ApprovedBy,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record ListingPriceChangeRejected(
    Guid ListingId,
    string VehicleId,
    Guid ChangeId,
    string RequestedBy,
    string RejectedBy,
    string? Reason,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record ListingLegalApproved(
    Guid ListingId,
    string VehicleId,
    string ApprovedBy,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record ListingActivated(
    Guid ListingId,
    string VehicleId,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

/// <summary>
/// A listing was published as a public, reference-only offering. It is visible to
/// anonymous callers but is not sellable and carries no verified sale price.
/// </summary>
public sealed record ListingPublishedAsReference(
    Guid ListingId,
    string VehicleId,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);
