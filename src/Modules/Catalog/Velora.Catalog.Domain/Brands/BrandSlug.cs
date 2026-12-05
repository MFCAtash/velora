using System.Text.RegularExpressions;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Brands;

/// <summary>
/// URL-safe brand slug. Normalized once, immutable afterwards.
/// </summary>
public sealed class BrandSlug : ValueObject
{
    public const int MaxLength = 140;

    private static readonly Regex ValidPattern = new(
        "^[a-z0-9]+(?:-[a-z0-9]+)*$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private BrandSlug(string value) => Value = value;

    public string Value { get; }

    public static Result<BrandSlug> Create(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Result.Failure<BrandSlug>(Error.Validation("brand.slug.empty", "Brand slug is required."));
        }

        var normalized = input.Trim().ToLowerInvariant()
            .Replace(' ', '-')
            .Replace('_', '-');

        while (normalized.Contains("--", StringComparison.Ordinal))
        {
            normalized = normalized.Replace("--", "-", StringComparison.Ordinal);
        }

        normalized = normalized.Trim('-');

        if (normalized.Length > MaxLength)
        {
            return Result.Failure<BrandSlug>(Error.Validation(
                "brand.slug.too_long",
                $"Brand slug must be at most {MaxLength} characters."));
        }

        if (!ValidPattern.IsMatch(normalized))
        {
            return Result.Failure<BrandSlug>(Error.Validation(
                "brand.slug.invalid",
                "Brand slug may contain only lowercase letters, digits, and single hyphens."));
        }

        return Result.Success(new BrandSlug(normalized));
    }

    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    public override string ToString() => Value;
}
