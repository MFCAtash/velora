using System.Diagnostics.CodeAnalysis;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Small, deterministic synonym dictionary for catalog search (ADR-032). Keys are normalized
/// Persian/English aliases; values are canonical brand slugs or English taxonomy terms already
/// stored in the read model. This is the single source shared by relevance scoring, suggestion
/// scoring, read-model text and the SQL query builder, so the four paths cannot drift.
///
/// The dictionary is intentionally small and honest: it only contains well-known public brand
/// spellings and standard body/fuel/model translations, not model nicknames or invented terms.
/// </summary>
public static class VehicleSearchVocabulary
{
    private static readonly (string Alias, string Canonical)[] AliasEntries =
    [
        ("بی ام و", "bmw"),
        ("بی‌ام‌و", "bmw"),
        ("ب ام و", "bmw"),
        ("بي‌ام‌و", "bmw"),
        ("بی ام وی", "bmw"),
        ("بی‌ام‌وی", "bmw"),
        ("bmw", "bmw"),
        ("bavarian motor works", "bmw"),

        ("بنز", "mercedes-benz"),
        ("مرسدس", "mercedes-benz"),
        ("مرسیدس", "mercedes-benz"),
        ("مرسدس بنز", "mercedes-benz"),
        ("مرسدس‌بنز", "mercedes-benz"),
        ("mercedes", "mercedes-benz"),
        ("mercedes benz", "mercedes-benz"),
        ("mercedes-benz", "mercedes-benz"),

        ("پورشه", "porsche"),
        ("پورش", "porsche"),
        ("porsche", "porsche"),

        ("جگوار", "jaguar"),
        ("جاگوار", "jaguar"),
        ("jaguar", "jaguar"),

        ("مازراتی", "maserati"),
        ("maserati", "maserati"),

        ("رولز رویس", "rolls-royce"),
        ("رولز‌رویس", "rolls-royce"),
        ("رویس", "rolls-royce"),
        ("rolls royce", "rolls-royce"),
        ("rolls-royce", "rolls-royce"),

        ("تسلا", "tesla"),
        ("tesla", "tesla"),

        ("هیوندای", "hyundai"),
        ("هیوندا", "hyundai"),
        ("هوندا", "hyundai"),
        ("hyundai", "hyundai"),

        ("تویوتا", "toyota"),
        ("toyota", "toyota"),
    ];

    /// <summary>
    /// Persian taxonomy terms for body type / fuel / model. They expand to English canonical
    /// values already stored in the read model, but they are deliberately excluded from the
    /// one-edit typo correction dictionary so a model token such as "su7" never "corrects" to "suv".
    /// </summary>
    private static readonly (string Alias, string Canonical)[] TaxonomyEntries =
    [
        ("مدل", "model"),
        ("کوپه", "coupe"),
        ("سدان", "sedan"),
        ("شاسی بلند", "suv"),
        ("شاسی‌بلند", "suv"),
        ("لند", "land"),
        ("کروزر", "cruiser"),
        ("برقی", "electric"),
        ("الکتریکی", "electric"),
        ("هیبرید", "hybrid"),
        ("بنزینی", "petrol"),
    ];

    private static readonly (string Alias, string Canonical)[] AllEntries =
        [.. AliasEntries, .. TaxonomyEntries];

    private static readonly Dictionary<string, string> AliasMap = BuildAliasMap();

    private static readonly (string Normalized, string Canonical)[] NormalizedAliases =
        AllEntries
            .Select(entry => (Normalized: SearchTextNormalizer.Normalize(entry.Alias), entry.Canonical))
            .Where(entry => entry.Normalized.Length > 0)
            .OrderByDescending(entry => entry.Normalized.Length)
            .ToArray();

    /// <summary>
    /// Single-token vocabulary used for one-edit query correction ("BNW" → "bmw", "بیع" → "بی").
    /// Multi-word aliases contribute their tokens; very short tokens are kept because Persian
    /// aliases such as «بی ام و» consist of them.
    /// </summary>
    private static readonly string[] KnownTokens = BuildKnownTokens();

    /// <summary>Normalized aliases for a canonical brand slug (BMW aliases for "bmw").</summary>
    public static IReadOnlyList<string> AliasesFor(string brandSlug)
    {
        var canonical = SearchTextNormalizer.Normalize(brandSlug);
        if (canonical.Length == 0) return [];

        return NormalizedAliases
            .Where(entry => string.Equals(entry.Canonical, canonical, StringComparison.Ordinal))
            .Select(entry => entry.Normalized)
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }

    /// <summary>Replaces known multi-word aliases inside a normalized query with canonical slugs.</summary>
    public static string ExpandAliases(string normalizedQuery)
    {
        if (string.IsNullOrWhiteSpace(normalizedQuery)) return string.Empty;

        var trimmed = normalizedQuery.Trim();
        if (AliasMap.TryGetValue(trimmed, out var exact)) return exact;

        var expanded = trimmed;
        foreach (var (alias, canonical) in NormalizedAliases)
        {
            if (alias.Length == 0) continue;
            if (expanded.Contains(alias, StringComparison.Ordinal))
            {
                expanded = expanded.Replace(alias, canonical, StringComparison.Ordinal);
            }
        }

        return expanded;
    }

    /// <summary>
    /// Token expansions used by the in-memory scorer: the token itself, its canonical brand slug
    /// and the hyphen/space-separated canonical parts.
    /// </summary>
    public static IEnumerable<string> ExpandToken(string token)
    {
        yield return token;

        if (!AliasMap.TryGetValue(token, out var canonical) || canonical == token) yield break;

        yield return canonical;
        foreach (var part in canonical.Split([' ', '-'], StringSplitOptions.RemoveEmptyEntries))
        {
            yield return part;
        }
    }

    /// <summary>
    /// Alternatives for a normalized query token, used to build the PostgreSQL tsquery. Adds
    /// exact alias/canonical expansions and safe one-edit brand corrections. The original token is
    /// always first so exact matches keep the best rank.
    /// </summary>
    public static IReadOnlyList<string> TokenAlternatives(string token)
    {
        if (string.IsNullOrWhiteSpace(token)) return [];

        var alternatives = new List<string>();
        Add(alternatives, token);

        foreach (var expansion in ExpandToken(token))
        {
            Add(alternatives, expansion);
        }

        if (token.Length >= 3)
        {
            var corrections = KnownTokens
                .Where(known => !string.Equals(known, token, StringComparison.Ordinal))
                .Where(known => VehicleSearchScorer.WithinOneEdit(token, known))
                .OrderBy(known => known[0] == token[0] ? 0 : 1)
                .ThenBy(known => Math.Abs(known.Length - token.Length))
                .ThenBy(known => known, StringComparer.Ordinal)
                .Take(2);

            foreach (var correction in corrections)
            {
                Add(alternatives, correction);
            }
        }

        return alternatives
            .Where(value => value.Length > 0 && !value.Contains(' ', StringComparison.Ordinal))
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }

    /// <summary>Checks whether a token is a known alias or canonical brand term (diagnostics/tests).</summary>
    public static bool IsKnownToken(string token, [NotNullWhen(true)] out string? canonical) =>
        AliasMap.TryGetValue(SearchTextNormalizer.Normalize(token), out canonical);

    private static void Add(List<string> values, string candidate)
    {
        if (candidate.Length == 0) return;
        if (values.Contains(candidate, StringComparer.Ordinal)) return;
        values.Add(candidate);
    }

    private static Dictionary<string, string> BuildAliasMap()
    {
        var map = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var (alias, canonical) in AllEntries)
        {
            var key = SearchTextNormalizer.Normalize(alias);
            if (key.Length == 0) continue;
            map.TryAdd(key, canonical);
        }

        return map;
    }

    private static string[] BuildKnownTokens()
    {
        var tokens = new List<string>();
        foreach (var (alias, canonical) in AliasEntries)
        {
            AddTokens(tokens, alias);
            AddTokens(tokens, canonical);
        }

        return tokens.Distinct(StringComparer.Ordinal).ToArray();
    }

    private static void AddTokens(List<string> tokens, string value)
    {
        var normalized = SearchTextNormalizer.Normalize(value);
        if (normalized.Length == 0) return;

        foreach (var part in normalized.Split([' ', '-'], StringSplitOptions.RemoveEmptyEntries))
        {
            if (part.Length >= 2 && !tokens.Contains(part, StringComparer.Ordinal))
            {
                tokens.Add(part);
            }
        }
    }
}
