using System.Text.RegularExpressions;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>Canonical storage type of a specification definition (B-02).</summary>
public enum SpecificationValueType
{
    Numeric,
    Text,
    Boolean,
}

/// <summary>Verification state of one specification value (B-02).</summary>
public enum SpecificationVerificationStatus
{
    Unverified,
    Verified,
    Rejected,
}

/// <summary>
/// Global specification definition (B-02). Created dynamically from spec leaves:
/// <c>code</c> is the dotted leaf path (e.g. <c>performance.power_hp</c>) and <c>group</c>
/// is its first segment. The canonical unit is inferred from the code suffix at creation;
/// each value row snapshots the unit so later curation does not rewrite history.
/// </summary>
public sealed class SpecificationDefinition : AggregateRoot<Guid>
{
    public const int CodeMaxLength = 200;
    public const int GroupMaxLength = 80;
    public const int UnitMaxLength = 32;

    private static readonly Regex CodePattern = new(
        "^[a-z][a-z0-9_]*([.][a-z][a-z0-9_]*)*$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex UnitPattern = new(
        "^[a-z0-9][a-z0-9._%/-]{0,31}$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private SpecificationDefinition()
    {
    }

    private SpecificationDefinition(
        Guid id,
        string code,
        string group,
        SpecificationValueType valueType,
        string? unitCode,
        int sortOrder,
        DateTimeOffset now)
        : base(id)
    {
        Code = code;
        Group = group;
        ValueType = valueType;
        UnitCode = unitCode;
        SortOrder = sortOrder;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string Code { get; private set; } = string.Empty;

    public string Group { get; private set; } = string.Empty;

    public SpecificationValueType ValueType { get; private set; }

    public string? UnitCode { get; private set; }

    public int SortOrder { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Result<SpecificationDefinition> Create(
        string? code,
        SpecificationValueType valueType,
        string? unitCode,
        int sortOrder,
        IClock clock)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return Result.Failure<SpecificationDefinition>(Error.Validation(
                "specification_definition.code.empty", "Specification code is required."));
        }

        var normalizedCode = code.Trim().ToLowerInvariant();
        if (normalizedCode.Length > CodeMaxLength || !CodePattern.IsMatch(normalizedCode))
        {
            return Result.Failure<SpecificationDefinition>(Error.Validation(
                "specification_definition.code.invalid",
                "Specification code must be dotted lowercase snake-case segments."));
        }

        if (sortOrder < 0)
        {
            return Result.Failure<SpecificationDefinition>(Error.Validation(
                "specification_definition.sort_order.invalid", "Sort order must not be negative."));
        }

        var normalizedUnit = NormalizeUnit(unitCode);
        if (normalizedUnit.Error is not null)
        {
            return Result.Failure<SpecificationDefinition>(normalizedUnit.Error);
        }

        var now = clock.UtcNow;
        return Result.Success(new SpecificationDefinition(
            Guid.CreateVersion7(),
            normalizedCode,
            GroupOf(normalizedCode),
            valueType,
            normalizedUnit.Value,
            sortOrder,
            now));
    }

    public static string GroupOf(string code)
    {
        var trimmed = code.Trim();
        var separator = trimmed.IndexOf('.');
        return separator < 0 ? trimmed : trimmed[..separator];
    }

    internal static (string? Value, Error? Error) NormalizeUnit(string? unitCode)
    {
        if (string.IsNullOrWhiteSpace(unitCode))
        {
            return (null, null);
        }

        var normalized = unitCode.Trim().ToLowerInvariant();
        if (normalized.Length > UnitMaxLength || !UnitPattern.IsMatch(normalized))
        {
            return (null, Error.Validation(
                "specification.unit.invalid", "Unit code is invalid."));
        }

        return (normalized, null);
    }
}

/// <summary>
/// One typed specification value for a trim-year and market (B-02). Provenance and verification
/// live on the row so a single verified value never makes its unverified siblings look verified.
/// Exactly one typed value column is populated, matching <see cref="ValueType"/>.
/// </summary>
public sealed class VehicleSpecification : AggregateRoot<Guid>
{
    public const string MarketGlobal = "GLOBAL";
    public const int MarketMaxLength = 20;
    public const int SourceNameMaxLength = 256;
    public const int SourceUrlMaxLength = 1024;
    public const int TextMaxLength = 1024;

    private static readonly Regex MarketPattern = new(
        "^[A-Z0-9][A-Z0-9_-]{0,19}$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private VehicleSpecification()
    {
    }

    private VehicleSpecification(
        Guid id,
        Guid trimYearId,
        Guid definitionId,
        SpecificationValueType valueType,
        string marketCode,
        decimal? numericValue,
        string? textValue,
        bool? booleanValue,
        string? unitCode,
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt,
        DateTimeOffset now)
        : base(id)
    {
        TrimYearId = trimYearId;
        DefinitionId = definitionId;
        ValueType = valueType;
        MarketCode = marketCode;
        NumericValue = numericValue;
        TextValue = textValue;
        BooleanValue = booleanValue;
        UnitCode = unitCode;
        SourceName = sourceName;
        SourceUrl = sourceUrl;
        VerificationStatus = verificationStatus;
        VerifiedAt = verifiedAt;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid TrimYearId { get; private set; }

    public Guid DefinitionId { get; private set; }

    public SpecificationValueType ValueType { get; private set; }

    public string MarketCode { get; private set; } = MarketGlobal;

    public decimal? NumericValue { get; private set; }

    public string? TextValue { get; private set; }

    public bool? BooleanValue { get; private set; }

    /// <summary>Unit snapshot taken when the value was recorded (see <see cref="SpecificationDefinition"/>).</summary>
    public string? UnitCode { get; private set; }

    public string? SourceName { get; private set; }

    public string? SourceUrl { get; private set; }

    public SpecificationVerificationStatus VerificationStatus { get; private set; }

    public DateTimeOffset? VerifiedAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public VehicleTrimYear? TrimYear { get; private set; }

    public SpecificationDefinition? Definition { get; private set; }

    public static Result<VehicleSpecification> Create(
        Guid trimYearId,
        Guid definitionId,
        SpecificationValueType valueType,
        string? marketCode,
        decimal? numericValue,
        string? textValue,
        bool? booleanValue,
        string? unitCode,
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt,
        IClock clock)
    {
        if (trimYearId == Guid.Empty)
        {
            return Result.Failure<VehicleSpecification>(Error.Validation(
                "vehicle_specification.trim_year.required", "A specification requires a trim year."));
        }

        if (definitionId == Guid.Empty)
        {
            return Result.Failure<VehicleSpecification>(Error.Validation(
                "vehicle_specification.definition.required", "A specification requires a definition."));
        }

        var validated = Validate(
            valueType, marketCode, numericValue, textValue, booleanValue,
            unitCode, sourceName, sourceUrl, verificationStatus, verifiedAt);
        if (validated.Error is not null)
        {
            return Result.Failure<VehicleSpecification>(validated.Error);
        }

        var v = validated.Value!;
        return Result.Success(new VehicleSpecification(
            Guid.CreateVersion7(),
            trimYearId,
            definitionId,
            valueType,
            v.MarketCode,
            numericValue,
            textValue,
            booleanValue,
            v.UnitCode,
            v.SourceName,
            v.SourceUrl,
            verificationStatus,
            verifiedAt,
            clock.UtcNow));
    }

    public Result Apply(
        SpecificationValueType valueType,
        string? marketCode,
        decimal? numericValue,
        string? textValue,
        bool? booleanValue,
        string? unitCode,
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt,
        IClock clock)
    {
        var validated = Validate(
            valueType, marketCode, numericValue, textValue, booleanValue,
            unitCode, sourceName, sourceUrl, verificationStatus, verifiedAt);
        if (validated.Error is not null)
        {
            return Result.Failure(validated.Error);
        }

        var v = validated.Value!;
        ValueType = valueType;
        MarketCode = v.MarketCode;
        NumericValue = numericValue;
        TextValue = textValue;
        BooleanValue = booleanValue;
        UnitCode = v.UnitCode;
        SourceName = v.SourceName;
        SourceUrl = v.SourceUrl;
        VerificationStatus = verificationStatus;
        VerifiedAt = verifiedAt;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public static string NormalizeMarket(string? marketCode)
    {
        if (string.IsNullOrWhiteSpace(marketCode))
        {
            return MarketGlobal;
        }

        return marketCode.Trim().ToUpperInvariant();
    }

    private sealed record ValidatedValues(string MarketCode, string? UnitCode, string? SourceName, string? SourceUrl);

    private static (ValidatedValues? Value, Error? Error) Validate(
        SpecificationValueType valueType,
        string? marketCode,
        decimal? numericValue,
        string? textValue,
        bool? booleanValue,
        string? unitCode,
        string? sourceName,
        string? sourceUrl,
        SpecificationVerificationStatus verificationStatus,
        DateTimeOffset? verifiedAt)
    {
        var typeMatches = valueType switch
        {
            SpecificationValueType.Numeric =>
                numericValue.HasValue && textValue is null && booleanValue is null,
            SpecificationValueType.Text =>
                numericValue is null && textValue is not null && booleanValue is null,
            SpecificationValueType.Boolean =>
                numericValue is null && textValue is null && booleanValue.HasValue,
            _ => false,
        };

        if (!typeMatches)
        {
            return (null, Error.Validation(
                "vehicle_specification.value.type_mismatch",
                "Exactly one typed value must be populated and it must match the value type."));
        }

        if (textValue is not null && textValue.Length > TextMaxLength)
        {
            return (null, Error.Validation(
                "vehicle_specification.value.too_long", $"Text value must be at most {TextMaxLength} characters."));
        }

        var normalizedMarket = NormalizeMarket(marketCode);
        if (normalizedMarket.Length > MarketMaxLength || !MarketPattern.IsMatch(normalizedMarket))
        {
            return (null, Error.Validation(
                "vehicle_specification.market.invalid", "Market code is invalid."));
        }

        var normalizedUnit = SpecificationDefinition.NormalizeUnit(unitCode);
        if (normalizedUnit.Error is not null)
        {
            return (null, normalizedUnit.Error);
        }

        var normalizedSourceName = NormalizeOptional(sourceName, SourceNameMaxLength);
        if (normalizedSourceName is null && !string.IsNullOrWhiteSpace(sourceName))
        {
            return (null, Error.Validation(
                "vehicle_specification.source_name.too_long", $"Source name must be at most {SourceNameMaxLength} characters."));
        }

        var normalizedSourceUrl = NormalizeOptional(sourceUrl, SourceUrlMaxLength);
        if (normalizedSourceUrl is null && !string.IsNullOrWhiteSpace(sourceUrl))
        {
            return (null, Error.Validation(
                "vehicle_specification.source_url.too_long", $"Source URL must be at most {SourceUrlMaxLength} characters."));
        }

        if (verificationStatus is SpecificationVerificationStatus.Verified or SpecificationVerificationStatus.Rejected)
        {
            if (verifiedAt is null || normalizedSourceName is null)
            {
                return (null, Error.Validation(
                    "vehicle_specification.verification.incomplete",
                    "Verified or rejected specifications require a source name and a verification timestamp."));
            }
        }
        else if (verifiedAt is not null)
        {
            return (null, Error.Validation(
                "vehicle_specification.verification.timestamp_forbidden",
                "Unverified specifications must not carry a verification timestamp."));
        }

        return (new ValidatedValues(normalizedMarket, normalizedUnit.Value, normalizedSourceName, normalizedSourceUrl), null);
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

/// <summary>Well-known specification group ordering shared by importer, API and SQL backfill.</summary>
public static class SpecificationGroups
{
    public static int RankOf(string group) => group switch
    {
        "engine" => 0,
        "performance" => 1,
        "dimensions" => 2,
        "capacity" => 3,
        "efficiency" => 4,
        _ => 100,
    };
}

/// <summary>
/// Infers the canonical unit from a specification code suffix. The same rules exist in the
/// migration backfill SQL; unknown codes simply have no inferred unit until curated.
/// </summary>
public static class SpecificationUnits
{
    public static string? InferFor(string? code)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return null;
        }

        var trimmed = code.Trim().ToLowerInvariant();
        var segmentStart = trimmed.LastIndexOf('.');
        var segment = segmentStart >= 0 ? trimmed[(segmentStart + 1)..] : trimmed;

        if (segment.EndsWith("_l_100km", StringComparison.Ordinal))
        {
            return "l/100km";
        }

        if (segment.EndsWith("_kwh_100km", StringComparison.Ordinal))
        {
            return "kwh/100km";
        }

        if (segment.EndsWith("_g_km", StringComparison.Ordinal))
        {
            return "g/km";
        }

        if (segment.EndsWith("_kwh", StringComparison.Ordinal))
        {
            return "kwh";
        }

        if (segment.EndsWith("_cc", StringComparison.Ordinal))
        {
            return "cc";
        }

        if (segment.EndsWith("_hp", StringComparison.Ordinal))
        {
            return "hp";
        }

        if (segment.EndsWith("_kw", StringComparison.Ordinal))
        {
            return "kw";
        }

        if (segment.EndsWith("_nm", StringComparison.Ordinal))
        {
            return "nm";
        }

        if (segment.EndsWith("_kph", StringComparison.Ordinal))
        {
            return "kph";
        }

        if (segment.EndsWith("_mm", StringComparison.Ordinal))
        {
            return "mm";
        }

        if (segment.EndsWith("_kg", StringComparison.Ordinal))
        {
            return "kg";
        }

        if (segment.EndsWith("_min", StringComparison.Ordinal))
        {
            return "min";
        }

        if (segment.EndsWith("_km", StringComparison.Ordinal))
        {
            return "km";
        }

        if (segment.EndsWith("_l", StringComparison.Ordinal))
        {
            return "l";
        }

        if (segment.EndsWith("_s", StringComparison.Ordinal))
        {
            return "s";
        }

        return null;
    }
}
