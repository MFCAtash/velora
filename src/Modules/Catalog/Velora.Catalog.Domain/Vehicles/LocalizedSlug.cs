using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>
/// Localized (fa/en) slug for taxonomy entries (B-04). Unlike the canonical
/// <see cref="TaxonomySlug"/>, Persian letters are valid: Arabic ي/ك are folded to
/// Persian ی/ک and every run of non letter/digit characters (including ZWNJ and spaces)
/// collapses to one hyphen. Uniqueness is scoped by (parent, language) in the database.
/// </summary>
public sealed class LocalizedSlug : ValueObject
{
    public const int MaxLength = 200;

    private LocalizedSlug(string value) => Value = value;

    public string Value { get; }

    public static string Normalize(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return string.Empty;
        }

        var folded = input.Trim()
            .Replace('ي', 'ی')
            .Replace('ك', 'ک')
            .ToLowerInvariant();

        var builder = new System.Text.StringBuilder(folded.Length);
        var lastWasHyphen = true; // also trims leading separators
        foreach (var ch in folded)
        {
            if (char.IsLetterOrDigit(ch))
            {
                builder.Append(ch);
                lastWasHyphen = false;
            }
            else if (!lastWasHyphen)
            {
                builder.Append('-');
                lastWasHyphen = true;
            }
        }

        return builder.ToString().TrimEnd('-');
    }

    public static Result<LocalizedSlug> Create(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Result.Failure<LocalizedSlug>(Error.Validation(
                "localized_slug.empty", "Localized slug is required."));
        }

        var normalized = Normalize(input);
        if (normalized.Length == 0)
        {
            return Result.Failure<LocalizedSlug>(Error.Validation(
                "localized_slug.invalid", "Localized slug must contain at least one letter or digit."));
        }

        if (normalized.Length > MaxLength)
        {
            return Result.Failure<LocalizedSlug>(Error.Validation(
                "localized_slug.too_long", $"Localized slug must be at most {MaxLength} characters."));
        }

        return Result.Success(new LocalizedSlug(normalized));
    }

    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Value;
    }

    public override string ToString() => Value;
}
