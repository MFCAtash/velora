using System.Text.Json;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>Web-facing vehicle card. Price is reference-only/null per ADR-006; real price is in Commerce.</summary>
public sealed record VehicleCardDto(
    string Id,
    string BrandSlug,
    string BrandName,
    string ModelSlug,
    string ModelName,
    string? Generation,
    string? TrimName,
    int ModelYear,
    string BodyType,
    string FuelType,
    string Transmission,
    string Drivetrain,
    int? PowerHp,
    ReferencePriceDto Price,
    string Availability,
    string? Location,
    VehicleImageDto? Image,
    SeoDto Seo,
    string VerificationStatus,
    bool IsConcept,
    string PublicationStatus);

/// <summary>Honest reference-only price placeholder. Catalog owns no price (ADR-006).</summary>
public sealed record ReferencePriceDto(
    decimal? Amount,
    string Currency,
    bool ReferenceOnly,
    bool Verified,
    string Source);

public sealed record VehicleImageDto(
    string Src,
    string Alt,
    bool Verified,
    string? AccentColor = null,
    string? Blurhash = null,
    IReadOnlyDictionary<string, VehicleMediaVariantDto>? Variants = null,
    bool ExifRemoved = false);

public sealed record SeoDto(string Title, string Description, string Slug);

/// <summary>Full vehicle detail. <see cref="Specs"/> is the original schema-valid JSON.</summary>
public sealed record VehicleDetailDto(
    VehicleCardDto Card,
    JsonElement Specs,
    JsonElement Provenance,
    IReadOnlyList<VehicleImageDto> Media);

public sealed record VehicleModelDto(
    Guid Id,
    string BrandSlug,
    string BrandName,
    string ModelSlug,
    string ModelName,
    int VehicleCount,
    string? LocalizedName = null,
    string? LocalizedSlug = null);

public sealed record VehicleTrimDto(
    Guid Id,
    string BrandSlug,
    string ModelSlug,
    string TrimSlug,
    string TrimName,
    int ModelYear,
    string? LocalizedName = null,
    string? LocalizedSlug = null);

public sealed record VehicleFacetsDto(
    IReadOnlyList<FacetValueDto> Brands,
    IReadOnlyList<FacetValueDto> BodyTypes,
    IReadOnlyList<FacetValueDto> FuelTypes,
    IReadOnlyList<FacetValueDto> Drivetrains);

public sealed record VehicleSpecificationDto(
    string DefinitionCode,
    string Group,
    string ValueType,
    string? UnitCode,
    decimal? NumericValue,
    string? TextValue,
    bool? BooleanValue,
    string MarketCode,
    string? SourceName,
    string? SourceUrl,
    string VerificationStatus,
    DateTimeOffset? VerifiedAt);

public sealed record VehicleFeatureDto(
    string Code,
    string Name,
    string Kind,
    IReadOnlyList<string> Categories,
    string? SourceName,
    string? SourceUrl,
    string VerificationStatus,
    DateTimeOffset? VerifiedAt);

public sealed record FacetValueDto(string Value, int Count);
