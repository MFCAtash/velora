using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>How a feature is supplied with a trim in a given model year (B-03).</summary>
public enum FeatureKind
{
    Standard,
    Option,
    Package,
}

/// <summary>
/// Global feature vocabulary (B-03). <see cref="Code"/> is the slugified canonical English
/// name; translations arrive in B-04. A feature may carry several category tags
/// (<see cref="VehicleFeatureCategory"/>), which is the multidimensional categorization.
/// </summary>
public sealed class VehicleFeatureDefinition : AggregateRoot<Guid>
{
    public const int CodeMaxLength = TaxonomySlug.MaxLength;
    public const int NameMaxLength = 240;

    private VehicleFeatureDefinition()
    {
    }

    private VehicleFeatureDefinition(Guid id, string code, string name, DateTimeOffset now) : base(id)
    {
        Code = code;
        Name = name;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string Code { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Result<VehicleFeatureDefinition> Create(string? name, string? code, IClock clock)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Result.Failure<VehicleFeatureDefinition>(Error.Validation(
                "feature_definition.name.empty", "Feature name is required."));
        }

        var trimmedName = name.Trim();
        if (trimmedName.Length > NameMaxLength)
        {
            return Result.Failure<VehicleFeatureDefinition>(Error.Validation(
                "feature_definition.name.too_long", $"Feature name must be at most {NameMaxLength} characters."));
        }

        var slugResult = TaxonomySlug.Create(code ?? TaxonomySlug.Normalize(trimmedName), "feature_definition.code");
        if (slugResult.IsFailure)
        {
            return Result.Failure<VehicleFeatureDefinition>(slugResult.Error);
        }

        var now = clock.UtcNow;
        return Result.Success(new VehicleFeatureDefinition(
            Guid.CreateVersion7(), slugResult.Value.Value, trimmedName, now));
    }

    /// <summary>Slug used as the stable definition code when a raw feature text is imported.</summary>
    public static string SlugFor(string? name) => TaxonomySlug.Normalize(name);
}

/// <summary>One controlled category tag from the fixed B-03 taxonomy.</summary>
public sealed class FeatureCategory : AggregateRoot<Guid>
{
    public const int CodeMaxLength = TaxonomySlug.MaxLength;
    public const int NameMaxLength = 120;

    private FeatureCategory()
    {
    }

    private FeatureCategory(Guid id, string code, string name, int sortOrder, DateTimeOffset now) : base(id)
    {
        Code = code;
        Name = name;
        SortOrder = sortOrder;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string Code { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public int SortOrder { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Result<FeatureCategory> Create(string? code, string? name, int sortOrder, IClock clock)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Result.Failure<FeatureCategory>(Error.Validation(
                "feature_category.name.empty", "Category name is required."));
        }

        var trimmedName = name.Trim();
        if (trimmedName.Length > NameMaxLength)
        {
            return Result.Failure<FeatureCategory>(Error.Validation(
                "feature_category.name.too_long", $"Category name must be at most {NameMaxLength} characters."));
        }

        if (sortOrder < 0)
        {
            return Result.Failure<FeatureCategory>(Error.Validation(
                "feature_category.sort_order.invalid", "Sort order must not be negative."));
        }

        var slugResult = TaxonomySlug.Create(code, "feature_category.code");
        if (slugResult.IsFailure)
        {
            return Result.Failure<FeatureCategory>(slugResult.Error);
        }

        var now = clock.UtcNow;
        return Result.Success(new FeatureCategory(
            Guid.CreateVersion7(), slugResult.Value.Value, trimmedName, sortOrder, now));
    }
}

/// <summary>Many-to-many tag link between a feature definition and a category (B-03).</summary>
public sealed class VehicleFeatureCategory : Entity<Guid>
{
    private VehicleFeatureCategory()
    {
    }

    private VehicleFeatureCategory(Guid id, Guid featureDefinitionId, Guid categoryId, DateTimeOffset now)
        : base(id)
    {
        FeatureDefinitionId = featureDefinitionId;
        CategoryId = categoryId;
        CreatedAt = now;
    }

    public Guid FeatureDefinitionId { get; private set; }

    public Guid CategoryId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public VehicleFeatureDefinition? FeatureDefinition { get; private set; }

    public FeatureCategory? Category { get; private set; }

    public static Result<VehicleFeatureCategory> Create(
        Guid featureDefinitionId,
        Guid categoryId,
        IClock clock)
    {
        if (featureDefinitionId == Guid.Empty || categoryId == Guid.Empty)
        {
            return Result.Failure<VehicleFeatureCategory>(Error.Validation(
                "feature_category_link.required", "A category link requires a feature and a category."));
        }

        return Result.Success(new VehicleFeatureCategory(
            Guid.CreateVersion7(), featureDefinitionId, categoryId, clock.UtcNow));
    }
}

/// <summary>
/// One feature supplied with a trim-year (B-03), with the same per-row provenance contract
/// as typed specifications (B-02). Unique per (trim-year, feature, kind).
/// </summary>
public sealed class TrimYearFeature : AggregateRoot<Guid>
{
    public const int SourceNameMaxLength = VehicleSpecification.SourceNameMaxLength;
    public const int SourceUrlMaxLength = VehicleSpecification.SourceUrlMaxLength;

    private TrimYearFeature()
    {
    }

    private TrimYearFeature(
        Guid id,
        Guid trimYearId,
        Guid featureDefinitionId,
        FeatureKind kind,
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt,
        DateTimeOffset now)
        : base(id)
    {
        TrimYearId = trimYearId;
        FeatureDefinitionId = featureDefinitionId;
        Kind = kind;
        SourceName = sourceName;
        SourceUrl = sourceUrl;
        VerificationStatus = verificationStatus;
        VerifiedAt = verifiedAt;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid TrimYearId { get; private set; }

    public Guid FeatureDefinitionId { get; private set; }

    public FeatureKind Kind { get; private set; }

    public string? SourceName { get; private set; }

    public string? SourceUrl { get; private set; }

    public SpecificationVerificationStatus VerificationStatus { get; private set; }

    public DateTimeOffset? VerifiedAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public VehicleTrimYear? TrimYear { get; private set; }

    public VehicleFeatureDefinition? FeatureDefinition { get; private set; }

    public static Result<TrimYearFeature> Create(
        Guid trimYearId,
        Guid featureDefinitionId,
        FeatureKind kind,
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt,
        IClock clock)
    {
        if (trimYearId == Guid.Empty)
        {
            return Result.Failure<TrimYearFeature>(Error.Validation(
                "trim_year_feature.trim_year.required", "A trim-year feature requires a trim year."));
        }

        if (featureDefinitionId == Guid.Empty)
        {
            return Result.Failure<TrimYearFeature>(Error.Validation(
                "trim_year_feature.feature.required", "A trim-year feature requires a feature definition."));
        }

        var validated = Validate(sourceName, sourceUrl, verificationStatus, verifiedAt);
        if (validated.Error is not null)
        {
            return Result.Failure<TrimYearFeature>(validated.Error);
        }

        var now = clock.UtcNow;
        return Result.Success(new TrimYearFeature(
            Guid.CreateVersion7(),
            trimYearId,
            featureDefinitionId,
            kind,
            validated.Value!.SourceName,
            validated.Value.SourceUrl,
            verificationStatus,
            verifiedAt,
            now));
    }

    public Result Apply(
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt,
        IClock clock)
    {
        var validated = Validate(sourceName, sourceUrl, verificationStatus, verifiedAt);
        if (validated.Error is not null)
        {
            return Result.Failure(validated.Error);
        }

        SourceName = validated.Value!.SourceName;
        SourceUrl = validated.Value.SourceUrl;
        VerificationStatus = verificationStatus;
        VerifiedAt = verifiedAt;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    private sealed record ValidatedSource(string? SourceName, string? SourceUrl);

    private static (ValidatedSource? Value, Error? Error) Validate(
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt)
    {
        var normalizedName = NormalizeOptional(sourceName, SourceNameMaxLength);
        if (normalizedName is null && !string.IsNullOrWhiteSpace(sourceName))
        {
            return (null, Error.Validation(
                "trim_year_feature.source_name.too_long", $"Source name must be at most {SourceNameMaxLength} characters."));
        }

        var normalizedUrl = NormalizeOptional(sourceUrl, SourceUrlMaxLength);
        if (normalizedUrl is null && !string.IsNullOrWhiteSpace(sourceUrl))
        {
            return (null, Error.Validation(
                "trim_year_feature.source_url.too_long", $"Source URL must be at most {SourceUrlMaxLength} characters."));
        }

        if (verificationStatus is SpecificationVerificationStatus.Verified or SpecificationVerificationStatus.Rejected)
        {
            if (verifiedAt is null || normalizedName is null)
            {
                return (null, Error.Validation(
                    "trim_year_feature.verification.incomplete",
                    "Verified or rejected features require a source name and a verification timestamp."));
            }
        }
        else if (verifiedAt is not null)
        {
            return (null, Error.Validation(
                "trim_year_feature.verification.timestamp_forbidden",
                "Unverified features must not carry a verification timestamp."));
        }

        return (new ValidatedSource(normalizedName, normalizedUrl), null);
    }

    private static string? NormalizeOptional(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        var trimmed = value.Trim();
        return trimmed.Length > maxLength ? null : trimmed;
    }
}

/// <summary>
/// The fixed B-03 category taxonomy and its deterministic keyword rules. The migration
/// backfill contains the same keyword table in SQL; keep the two in step.
/// </summary>
public static class FeatureCategoryRules
{
    public const string GeneralCode = "general";

    public sealed record CategorySeed(string Code, string Name, int SortOrder, IReadOnlyList<string> Keywords);

    public static IReadOnlyList<CategorySeed> Categories { get; } =
    [
        new("powertrain", "Powertrain", 0,
            ["engine", "motor", "electric", "hybrid", "turbo", "steptronic", "transmission", "gearbox", "xdrive", "quattro", "4matic", "plug-in", "cylinder", "diesel"]),
        new("chassis", "Chassis & suspension", 1,
            ["suspension", "differential", "servotronic", "steering", "damping", "chassis", "anti-roll", "ride control", "active roll"]),
        new("brakes", "Brakes", 2,
            ["brake"]),
        new("dynamics", "Driving dynamics", 3,
            ["dynamic mode", "launch control", "track mode", "traction control", "stability", "dsc", "drive mode", "sport mode"]),
        new("safety", "Safety", 4,
            ["collision", "emergency braking", "airbag", "traction control", "stability", "dsc", "pre-collision"]),
        new("assistance", "Driver assistance", 5,
            ["cruise control", "lane", "blind spot", "blind-spot", "parking", "camera", "head-up", "head up", "driver assistance", "driving assistant", "sensor", "automatic emergency"]),
        new("infotainment", "Infotainment", 6,
            ["display", "idrive", "carplay", "android auto", "audio", "screen", "navigation", "head-up", "head up", "hud", "instrument", "voice", "speaker"]),
        new("connectivity", "Connectivity", 7,
            ["wireless", "bluetooth", "wi-fi", "wifi", "connected", "carplay", "android auto", "ota", "smartphone"]),
        new("comfort", "Comfort & climate", 8,
            ["climate", "heated", "ventilated", "massage", "acoustic", "sunshade", "air conditioning", "fragrance"]),
        new("seats", "Seats", 9,
            ["seat"]),
        new("interior", "Interior", 10,
            ["trim", "leather", "steering wheel", "dashboard", "alcantara"]),
        new("exterior", "Exterior", 11,
            ["aerodynamic", "aero", "spoiler", "roof", "diffuser", "grille", "mirror"]),
        new("lighting", "Lighting", 12,
            ["lighting", "laserlight", "headlight", "led", "ambient light"]),
        new("wheels", "Wheels & tires", 13,
            ["wheels", "alloy wheel", "rim", "tire", "tyre"]),
        new("charging", "Charging & battery", 14,
            ["charging", "charger", "wallbox", "vehicle-to-load", "vehicle-to-home"]),
        new("performance", "Performance", 15,
            ["performance", "sport", "track", "launch"]),
        new(GeneralCode, "General", 16, []),
    ];

    public static IReadOnlyList<string> CategoriesFor(string? featureName)
    {
        if (string.IsNullOrWhiteSpace(featureName))
        {
            return [GeneralCode];
        }

        var lowered = featureName.Trim().ToLowerInvariant();
        var matches = Categories
            .Where(category => category.Keywords.Any(keyword =>
                lowered.Contains(keyword, StringComparison.Ordinal)))
            .Select(category => category.Code)
            .ToList();

        return matches.Count == 0 ? [GeneralCode] : matches;
    }
}
