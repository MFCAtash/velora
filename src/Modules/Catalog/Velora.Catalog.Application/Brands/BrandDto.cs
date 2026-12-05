using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Application.Brands;

public sealed record BrandDto(
    Guid Id,
    string Name,
    string Slug,
    string? LogoUrl,
    BrandStatus Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt)
{
    public static BrandDto FromDomain(Brand brand) => new(
        brand.Id,
        brand.Name,
        brand.Slug.Value,
        brand.LogoUrl,
        brand.Status,
        brand.CreatedAt,
        brand.UpdatedAt);
}
