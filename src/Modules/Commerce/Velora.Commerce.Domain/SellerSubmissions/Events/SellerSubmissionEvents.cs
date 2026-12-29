using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.SellerSubmissions.Events;

/// <summary>A seller submitted (or resubmitted) an offer for staff review.</summary>
public sealed record SellerSubmissionSubmitted(
    Guid SubmissionId,
    Guid OwnerUserId,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

/// <summary>Staff decided on a submission: Approved, Rejected or ChangesRequested.</summary>
public sealed record SellerSubmissionReviewed(
    Guid SubmissionId,
    Guid OwnerUserId,
    string Decision,
    string ReviewedBy,
    string? Reason,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

/// <summary>The owner withdrew their submission before a final decision.</summary>
public sealed record SellerSubmissionWithdrawn(
    Guid SubmissionId,
    Guid OwnerUserId,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);
