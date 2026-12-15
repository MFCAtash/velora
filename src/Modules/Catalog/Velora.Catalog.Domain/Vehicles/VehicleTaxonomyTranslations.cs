using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>Localized name/slug of a vehicle model for one language (B-04).</summary>
public sealed class VehicleModelTranslation : Entity<Guid>
{
    private VehicleModelTranslation()
    {
    }

    private VehicleModelTranslation(Guid id, string languageCode, string name, string slug) : base(id)
    {
        LanguageCode = languageCode;
        Name = name;
        Slug = slug;
    }

    public string LanguageCode { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public string Slug { get; private set; } = string.Empty;

    internal static VehicleModelTranslation Create(string languageCode, string name, string slug) =>
        new(Guid.CreateVersion7(), languageCode, name, slug);

    internal void Update(string name, string slug)
    {
        Name = name;
        Slug = slug;
    }
}

/// <summary>Localized name/slug of a vehicle generation for one language (B-04).</summary>
public sealed class VehicleGenerationTranslation : Entity<Guid>
{
    private VehicleGenerationTranslation()
    {
    }

    private VehicleGenerationTranslation(Guid id, string languageCode, string name, string slug) : base(id)
    {
        LanguageCode = languageCode;
        Name = name;
        Slug = slug;
    }

    public string LanguageCode { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public string Slug { get; private set; } = string.Empty;

    internal static VehicleGenerationTranslation Create(string languageCode, string name, string slug) =>
        new(Guid.CreateVersion7(), languageCode, name, slug);

    internal void Update(string name, string slug)
    {
        Name = name;
        Slug = slug;
    }
}

/// <summary>Localized name/slug of a vehicle trim for one language (B-04).</summary>
public sealed class VehicleTrimTranslation : Entity<Guid>
{
    private VehicleTrimTranslation()
    {
    }

    private VehicleTrimTranslation(Guid id, string languageCode, string name, string slug) : base(id)
    {
        LanguageCode = languageCode;
        Name = name;
        Slug = slug;
    }

    public string LanguageCode { get; private set; } = string.Empty;

    public string Name { get; private set; } = string.Empty;

    public string Slug { get; private set; } = string.Empty;

    internal static VehicleTrimTranslation Create(string languageCode, string name, string slug) =>
        new(Guid.CreateVersion7(), languageCode, name, slug);

    internal void Update(string name, string slug)
    {
        Name = name;
        Slug = slug;
    }
}

internal static class TaxonomyTranslationGuard
{
    public static (string? LanguageCode, string? Name, string? Slug, Error? Error) Validate(
        string? languageCode,
        string? name,
        string? slug,
        string codePrefix)
    {
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Trim().Length is < 2 or > 10)
        {
            return (null, null, null, Error.Validation(
                $"{codePrefix}.language", "Language code is invalid."));
        }

        if (string.IsNullOrWhiteSpace(name))
        {
            return (null, null, null, Error.Validation(
                $"{codePrefix}.name.empty", "Translation name is required."));
        }

        var trimmedName = name.Trim();
        if (trimmedName.Length > VehicleModel.NameMaxLength)
        {
            return (null, null, null, Error.Validation(
                $"{codePrefix}.name.too_long",
                $"Translation name must be at most {VehicleModel.NameMaxLength} characters."));
        }

        var slugResult = LocalizedSlug.Create(slug ?? trimmedName);
        if (slugResult.IsFailure)
        {
            return (null, null, null, slugResult.Error);
        }

        return (languageCode.Trim().ToLowerInvariant(), trimmedName, slugResult.Value.Value, null);
    }
}
