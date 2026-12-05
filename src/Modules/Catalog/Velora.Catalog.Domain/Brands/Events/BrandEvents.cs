using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Brands.Events;

public sealed record BrandCreated(Guid BrandId, string Name, string Slug, DateTimeOffset OccurredAt)
    : DomainEvent(OccurredAt);

public sealed record BrandUpdated(Guid BrandId, string Name, string Slug, DateTimeOffset OccurredAt)
    : DomainEvent(OccurredAt);

public sealed record BrandPublished(Guid BrandId, string Name, string Slug, DateTimeOffset OccurredAt)
    : DomainEvent(OccurredAt);
