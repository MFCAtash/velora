using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// Normalized catalog taxonomy (B-01): Brand → Model → Generation → Trim → TrimYear.
///
/// These entities are the source of truth for model/trim identity. <see cref="Vehicle"/>
/// keeps its flat brand/model/generation/trim/year columns as a denormalized projection
/// for the existing read path, plus a nullable <c>trim_year_id</c> foreign key.
/// Slugs are canonical (English) in B-01; translations arrive in B-04.
/// </summary>
public sealed class VehicleModel : AggregateRoot<Guid>
{
    public const int NameMaxLength = 160;

    private readonly List<VehicleModelTranslation> _translations = [];

    private VehicleModel()
    {
    }

    private VehicleModel(Guid id, Guid brandId, string name, TaxonomySlug slug, DateTimeOffset now)
        : base(id)
    {
        BrandId = brandId;
        Name = name;
        Slug = slug;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid BrandId { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public TaxonomySlug Slug { get; private set; } = null!;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyCollection<VehicleModelTranslation> Translations => _translations.AsReadOnly();

    public Brand? Brand { get; private set; }

    public static Result<VehicleModel> Create(Guid brandId, string? name, string? slug, IClock clock)
    {
        if (brandId == Guid.Empty)
        {
            return Result.Failure<VehicleModel>(Error.Validation(
                "vehicle_model.brand.required", "A model requires a brand."));
        }

        var nameError = TaxonomyGuard.ValidateName(name, "vehicle_model.name");
        if (nameError is not null)
        {
            return Result.Failure<VehicleModel>(nameError);
        }

        var slugResult = TaxonomySlug.Create(slug, "vehicle_model.slug");
        if (slugResult.IsFailure)
        {
            return Result.Failure<VehicleModel>(slugResult.Error);
        }

        var now = clock.UtcNow;
        return Result.Success(new VehicleModel(
            Guid.CreateVersion7(), brandId, name!.Trim(), slugResult.Value, now));
    }

    public Result UpsertTranslation(string? languageCode, string? name, string? slug, IClock clock)
    {
        var validated = TaxonomyTranslationGuard.Validate(languageCode, name, slug, "vehicle_model.translation");
        if (validated.Error is not null)
        {
            return Result.Failure(validated.Error);
        }

        var existing = _translations.SingleOrDefault(t => t.LanguageCode == validated.LanguageCode);
        if (existing is null)
        {
            _translations.Add(VehicleModelTranslation.Create(
                validated.LanguageCode!, validated.Name!, validated.Slug!));
        }
        else
        {
            existing.Update(validated.Name!, validated.Slug!);
        }

        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }
}

/// <summary>Design generation of a model (e.g. <c>G90</c>, <c>992</c>).</summary>
public sealed class VehicleGeneration : AggregateRoot<Guid>
{
    public const int NameMaxLength = 160;
    public const int MinYear = 1900;
    public const int MaxYear = 2100;

    private readonly List<VehicleGenerationTranslation> _translations = [];

    private VehicleGeneration()
    {
    }

    private VehicleGeneration(
        Guid id,
        Guid modelId,
        string name,
        TaxonomySlug slug,
        int? yearFrom,
        int? yearTo,
        DateTimeOffset now)
        : base(id)
    {
        ModelId = modelId;
        Name = name;
        Slug = slug;
        YearFrom = yearFrom;
        YearTo = yearTo;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid ModelId { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public TaxonomySlug Slug { get; private set; } = null!;

    public int? YearFrom { get; private set; }

    public int? YearTo { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyCollection<VehicleGenerationTranslation> Translations => _translations.AsReadOnly();

    public VehicleModel? Model { get; private set; }

    public static Result<VehicleGeneration> Create(
        Guid modelId,
        string? name,
        string? slug,
        int? yearFrom,
        int? yearTo,
        IClock clock)
    {
        if (modelId == Guid.Empty)
        {
            return Result.Failure<VehicleGeneration>(Error.Validation(
                "vehicle_generation.model.required", "A generation requires a model."));
        }

        var nameError = TaxonomyGuard.ValidateName(name, "vehicle_generation.name");
        if (nameError is not null)
        {
            return Result.Failure<VehicleGeneration>(nameError);
        }

        var slugResult = TaxonomySlug.Create(slug, "vehicle_generation.slug");
        if (slugResult.IsFailure)
        {
            return Result.Failure<VehicleGeneration>(slugResult.Error);
        }

        var yearError = TaxonomyGuard.ValidateRange(yearFrom, yearTo, "vehicle_generation.year");
        if (yearError is not null)
        {
            return Result.Failure<VehicleGeneration>(yearError);
        }

        var now = clock.UtcNow;
        return Result.Success(new VehicleGeneration(
            Guid.CreateVersion7(), modelId, name!.Trim(), slugResult.Value, yearFrom, yearTo, now));
    }

    public Result UpsertTranslation(string? languageCode, string? name, string? slug, IClock clock)
    {
        var validated = TaxonomyTranslationGuard.Validate(languageCode, name, slug, "vehicle_generation.translation");
        if (validated.Error is not null)
        {
            return Result.Failure(validated.Error);
        }

        var existing = _translations.SingleOrDefault(t => t.LanguageCode == validated.LanguageCode);
        if (existing is null)
        {
            _translations.Add(VehicleGenerationTranslation.Create(
                validated.LanguageCode!, validated.Name!, validated.Slug!));
        }
        else
        {
            existing.Update(validated.Name!, validated.Slug!);
        }

        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }
}

/// <summary>Trim level of a generation (e.g. <c>competition</c>, <c>gt3-rs</c>).</summary>
public sealed class VehicleTrim : AggregateRoot<Guid>
{
    public const int NameMaxLength = 160;

    private readonly List<VehicleTrimTranslation> _translations = [];

    private VehicleTrim()
    {
    }

    private VehicleTrim(Guid id, Guid generationId, string name, TaxonomySlug slug, DateTimeOffset now)
        : base(id)
    {
        GenerationId = generationId;
        Name = name;
        Slug = slug;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public Guid GenerationId { get; private set; }

    public string Name { get; private set; } = string.Empty;

    public TaxonomySlug Slug { get; private set; } = null!;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyCollection<VehicleTrimTranslation> Translations => _translations.AsReadOnly();

    public VehicleGeneration? Generation { get; private set; }

    public static Result<VehicleTrim> Create(Guid generationId, string? name, string? slug, IClock clock)
    {
        if (generationId == Guid.Empty)
        {
            return Result.Failure<VehicleTrim>(Error.Validation(
                "vehicle_trim.generation.required", "A trim requires a generation."));
        }

        var nameError = TaxonomyGuard.ValidateName(name, "vehicle_trim.name");
        if (nameError is not null)
        {
            return Result.Failure<VehicleTrim>(nameError);
        }

        var slugResult = TaxonomySlug.Create(slug, "vehicle_trim.slug");
        if (slugResult.IsFailure)
        {
            return Result.Failure<VehicleTrim>(slugResult.Error);
        }

        return Result.Success(new VehicleTrim(
            Guid.CreateVersion7(), generationId, name!.Trim(), slugResult.Value, clock.UtcNow));
    }

    public Result UpsertTranslation(string? languageCode, string? name, string? slug, IClock clock)
    {
        var validated = TaxonomyTranslationGuard.Validate(languageCode, name, slug, "vehicle_trim.translation");
        if (validated.Error is not null)
        {
            return Result.Failure(validated.Error);
        }

        var existing = _translations.SingleOrDefault(t => t.LanguageCode == validated.LanguageCode);
        if (existing is null)
        {
            _translations.Add(VehicleTrimTranslation.Create(
                validated.LanguageCode!, validated.Name!, validated.Slug!));
        }
        else
        {
            existing.Update(validated.Name!, validated.Slug!);
        }

        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }
}

/// <summary>A trim offered in one model year (unique per trim + year).</summary>
public sealed class VehicleTrimYear : AggregateRoot<Guid>
{
    private VehicleTrimYear()
    {
    }

    private VehicleTrimYear(Guid id, Guid trimId, int year, DateTimeOffset now) : base(id)
    {
        TrimId = trimId;
        Year = year;
        CreatedAt = now;
    }

    public Guid TrimId { get; private set; }

    public int Year { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public VehicleTrim? Trim { get; private set; }

    public static Result<VehicleTrimYear> Create(Guid trimId, int year, IClock clock)
    {
        if (trimId == Guid.Empty)
        {
            return Result.Failure<VehicleTrimYear>(Error.Validation(
                "vehicle_trim_year.trim.required", "A trim year requires a trim."));
        }

        if (year is < VehicleGeneration.MinYear or > VehicleGeneration.MaxYear)
        {
            return Result.Failure<VehicleTrimYear>(Error.Validation(
                "vehicle_trim_year.year.invalid",
                $"Model year must be between {VehicleGeneration.MinYear} and {VehicleGeneration.MaxYear}."));
        }

        return Result.Success(new VehicleTrimYear(Guid.CreateVersion7(), trimId, year, clock.UtcNow));
    }
}

internal static class TaxonomyGuard
{
    public const int NameMaxLength = 160;

    public static Error? ValidateName(string? name, string codePrefix)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Error.Validation($"{codePrefix}.empty", "Name is required.");
        }

        var trimmed = name.Trim();
        if (trimmed.Length > NameMaxLength)
        {
            return Error.Validation(
                $"{codePrefix}.too_long",
                $"Name must be at most {NameMaxLength} characters.");
        }

        return null;
    }

    public static Error? ValidateRange(int? from, int? to, string codePrefix)
    {
        if (from is not null and (< VehicleGeneration.MinYear or > VehicleGeneration.MaxYear)
            || to is not null and (< VehicleGeneration.MinYear or > VehicleGeneration.MaxYear))
        {
            return Error.Validation(
                $"{codePrefix}.invalid",
                $"Years must be between {VehicleGeneration.MinYear} and {VehicleGeneration.MaxYear}.");
        }

        if (from is not null && to is not null && from > to)
        {
            return Error.Validation($"{codePrefix}.range", "YearFrom must not be after YearTo.");
        }

        return null;
    }
}
