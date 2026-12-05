using Velora.BuildingBlocks.Domain;

namespace Velora.Identity.Domain;

public sealed record UserRegistered(Guid UserId, string Email, DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record EmailVerified(Guid UserId, DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record PasswordResetRequested(Guid UserId, DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record PasswordChanged(Guid UserId, DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);

public sealed record MfaEnrolled(Guid UserId, MfaFactorType Type, DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);
