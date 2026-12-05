using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Brands.Events;

namespace Velora.Catalog.Domain.Brands;

/// <summary>
/// Brand aggregate. The catalog's source of truth for brand identity and publication state.
/// </summary>
public sealed class Brand : AggregateRoot<Guid>
{
    public const int NameMaxLength = 120;

    private readonly List<BrandTranslation> _translations = [];

    private Brand()
    {
    }

    private Brand(Guid id, string name, BrandSlug slug, string? logoUrl, DateTimeOffset now)
        : base(id)
    {
        Name = name;
        Slug = slug;
        LogoUrl = logoUrl;
        Status = BrandStatus.Draft;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string Name { get; private set; } = string.Empty;

    public BrandSlug Slug { get; private set; } = null!;

    public string? LogoUrl { get; private set; }

    public BrandStatus Status { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public DateTimeOffset? DeletedAt { get; private set; }

    public IReadOnlyCollection<BrandTranslation> Translations => _translations.AsReadOnly();

    public bool IsDeleted => DeletedAt is not null;

    public static Result<Brand> Create(string? name, string? slug, string? logoUrl, IClock clock)
    {
        var nameError = ValidateName(name);
        if (nameError is not null)
        {
            return Result.Failure<Brand>(nameError);
        }

        var slugResult = BrandSlug.Create(slug);
        if (slugResult.IsFailure)
        {
            return Result.Failure<Brand>(slugResult.Error);
        }

        var now = clock.UtcNow;
        var brand = new Brand(Guid.CreateVersion7(), name!.Trim(), slugResult.Value, Normalize(logoUrl), now);
        brand.RaiseDomainEvent(new BrandCreated(brand.Id, brand.Name, brand.Slug.Value, now));
        return Result.Success(brand);
    }

    public Result Rename(string? name, IClock clock)
    {
        var error = ValidateName(name);
        if (error is not null)
        {
            return Result.Failure(error);
        }

        if (string.Equals(Name, name!.Trim(), StringComparison.Ordinal))
        {
            return Result.Success();
        }

        Name = name.Trim();
        Touch(clock);
        RaiseDomainEvent(new BrandUpdated(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    public Result ChangeSlug(string? slug, IClock clock)
    {
        var slugResult = BrandSlug.Create(slug);
        if (slugResult.IsFailure)
        {
            return Result.Failure(slugResult.Error);
        }

        if (Slug == slugResult.Value)
        {
            return Result.Success();
        }

        Slug = slugResult.Value;
        Touch(clock);
        RaiseDomainEvent(new BrandUpdated(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    public Result ChangeLogo(string? logoUrl, IClock clock)
    {
        var normalized = Normalize(logoUrl);
        if (string.Equals(LogoUrl, normalized, StringComparison.Ordinal))
        {
            return Result.Success();
        }

        LogoUrl = normalized;
        Touch(clock);
        RaiseDomainEvent(new BrandUpdated(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    public Result Publish(IClock clock)
    {
        if (Status == BrandStatus.Published)
        {
            return Result.Success();
        }

        Status = BrandStatus.Published;
        Touch(clock);
        RaiseDomainEvent(new BrandPublished(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    public Result Archive(IClock clock)
    {
        if (Status == BrandStatus.Archived)
        {
            return Result.Success();
        }

        Status = BrandStatus.Archived;
        Touch(clock);
        RaiseDomainEvent(new BrandUpdated(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    public Result AddTranslation(string? languageCode, string? name, string? description, IClock clock)
    {
        if (string.IsNullOrWhiteSpace(languageCode) || languageCode.Trim().Length is < 2 or > 10)
        {
            return Result.Failure(Error.Validation("brand.translation.language", "Language code is invalid."));
        }

        var nameError = ValidateName(name);
        if (nameError is not null)
        {
            return Result.Failure(nameError);
        }

        var normalizedLanguage = languageCode.Trim().ToLowerInvariant();
        var existing = _translations.SingleOrDefault(t => t.LanguageCode == normalizedLanguage);

        if (existing is null)
        {
            _translations.Add(BrandTranslation.Create(normalizedLanguage, name!.Trim(), Normalize(description)));
        }
        else
        {
            existing.Update(name!.Trim(), Normalize(description));
        }

        Touch(clock);
        RaiseDomainEvent(new BrandUpdated(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    public Result SoftDelete(IClock clock)
    {
        if (IsDeleted)
        {
            return Result.Success();
        }

        DeletedAt = clock.UtcNow;
        Touch(clock);
        RaiseDomainEvent(new BrandUpdated(Id, Name, Slug.Value, clock.UtcNow));
        return Result.Success();
    }

    private static Error? ValidateName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Error.Validation("brand.name.empty", "Brand name is required.");
        }

        var trimmed = name.Trim();
        if (trimmed.Length is < 2 or > NameMaxLength)
        {
            return Error.Validation(
                "brand.name.length",
                $"Brand name must be between 2 and {NameMaxLength} characters.");
        }

        return null;
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private void Touch(IClock clock) => UpdatedAt = clock.UtcNow;
}
