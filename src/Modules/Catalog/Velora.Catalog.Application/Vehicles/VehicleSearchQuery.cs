namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Single source for the free-text query shape used by the PostgreSQL read path (ADR-032) and by
/// the search PoC harness: normalization, tokenization and tsquery construction. Living in the
/// Application layer (next to the vocabulary) keeps the four search paths from drifting and lets
/// unit tests pin the exact query string without a database.
///
/// The tokenizer mirrors the previous <c>VehicleSearchSql</c> behaviour exactly: only letters,
/// digits and hyphens survive, hyphens are trimmed, and every token expands through
/// <see cref="VehicleSearchVocabulary.TokenAlternatives"/> (aliases + safe one-edit corrections).
/// </summary>
public static class VehicleSearchQuery
{
    /// <summary>Normalized query text (Persian/Arabic folding, ZWNJ → space, lowercase).</summary>
    public static string Normalize(string? search) => SearchTextNormalizer.Normalize(search);

    /// <summary>Query tokens after normalization and punctuation stripping.</summary>
    public static IReadOnlyList<string> Tokens(string? search)
    {
        var normalized = Normalize(search);
        if (normalized.Length == 0) return [];

        var tokens = new List<string>();
        foreach (var raw in normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            var cleaned = new string(raw.Where(ch => char.IsLetterOrDigit(ch) || ch == '-').ToArray()).Trim('-');
            if (cleaned.Length > 0) tokens.Add(cleaned);
        }

        return tokens;
    }

    /// <summary>
    /// Builds the tsquery string the SQL read path passes to <c>to_tsquery('simple', …)</c>.
    /// Groups are AND-ed; each group is the OR of a token's alternatives. Returns <c>null</c>
    /// when no token survives.
    /// </summary>
    public static string? BuildTsQuery(IReadOnlyList<string> tokens)
    {
        ArgumentNullException.ThrowIfNull(tokens);

        var groups = new List<string>(tokens.Count);
        foreach (var token in tokens)
        {
            var alternatives = VehicleSearchVocabulary.TokenAlternatives(token);
            if (alternatives.Count == 0) continue;

            var lexemes = alternatives
                .Select(alternative => $"'{Escape(alternative)}':*")
                .ToList();
            groups.Add(lexemes.Count == 1
                ? lexemes[0]
                : $"({string.Join(" | ", lexemes)})");
        }

        return groups.Count == 0 ? null : string.Join(" & ", groups);
    }

    /// <inheritdoc cref="BuildTsQuery(IReadOnlyList{string})"/>
    public static string? BuildTsQuery(string? search) => BuildTsQuery(Tokens(search));

    private static string Escape(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal).Replace("'", "''", StringComparison.Ordinal);

    /// <summary>Diagnostic helper for the PoC harness: normalized text plus its tsquery.</summary>
    public static (string Normalized, string? TsQuery) Describe(string? search) =>
        (Normalize(search), BuildTsQuery(search));
}
