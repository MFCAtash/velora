using System.Text.RegularExpressions;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// URL-safe slug shared by the catalog taxonomy (model, generation, trim).
/// Normalization is deliberately identical to the SQL backfill in the
/// <c>AddVehicleTaxonomy</c> migration: any run of non <c>[a-z0-9]</c> becomes one hyphen.
/// </summary>
public sealed class TaxonomySlug : ValueObject
{
    public const int MaxLength = 160;

    private static readonly Regex InvalidRuns = new(
        "[^a-z0-9]+",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex ValidPattern = new(
        "^[a-z0-9]+(?:-[a-z0-9]+)*$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private TaxonomySlug(string value) => Value = value;

    public string Value { get; }

    public static string Normalize(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return string.Empty;
        }

        var lowered = input.Trim().ToLowerInvariant();
        var replaced = InvalidRuns.Replace(lowered, "-");
        return replaced.Trim('-');
    }

    public static Result<TaxonomySlug> Create(string? input, string codePrefix = "taxonomy.slug")
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Result.Failure<TaxonomySlug>(Error.Validation($"{codePrefix}.empty", "Slug is required."));
        }

        var normalized = Normalize(input);
        if (normalized.Length == 0)
        {
            return Result.Failure<TaxonomySlug>(Error.Validation(
                $"{codePrefix}.invalid",
                "Slug must contain at least one lowercase letter or digit."));
        }

        if (normalized.Length > MaxLength)
        {
            return Result.Failure<TaxonomySlug>(Error.Validation(
                $"{codePrefix}.too_long",
                $"Slug must be at most {MaxLength} characters."));
        }

        if (!ValidPattern.IsMatch(normalized))
        {
            return Result.Failure<TaxonomySlug>(Error.Validation(
                $"{codePrefix}.invalid",
                "Slug may contain only lowercase letters, digits, and single hyphens."));
        }

        return Result.Success(new TaxonomySlug(normalized));
    }

    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    public override string ToString() => Value;
}
