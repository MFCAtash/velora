using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Relevance scoring + lightweight matching for verified catalog fields only.
/// No price/VIN/listing (ADR-006). Pure + deterministic; unit-tested.
/// </summary>
public static class VehicleSearchScorer
{
    /// <summary>
    /// Small synonym dictionary for brand/model matching (not a general synonym engine).
    /// Keys are normalized Persian/English aliases; values are canonical catalog terms.
    /// </summary>
    private static readonly (string Alias, string Canonical)[] Aliases =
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
        ("رولز رویس", "rolls-royce"),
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

    private static readonly Dictionary<string, string> AliasMap = BuildAliasMap();

    public static int Score(Vehicle vehicle, string? query)
    {
        var trimmed = SearchTextNormalizer.Normalize(query);
        if (string.IsNullOrEmpty(trimmed)) return 0;

        var expandedQuery = ExpandAliases(trimmed);
        var queryTokens = SearchTextNormalizer.Tokenize(expandedQuery);
        if (queryTokens.Count == 0) return 0;

        var fields = Fields(vehicle).ToList();
        if (fields.Count == 0) return 0;

        var total = 0;
        foreach (var token in queryTokens)
        {
            var tokenScore = TokenScore(token, fields);
            if (tokenScore == 0) return 0;      // every query token must match (AND semantics)
            total += tokenScore;
        }

        // Phrase-level boosts on high-signal identity fields.
        var identity = SearchTextNormalizer.Normalize($"{vehicle.BrandName} {vehicle.ModelName} {vehicle.TrimName} {vehicle.Id}");
        var phrase = SearchTextNormalizer.Normalize(expandedQuery);
        if (identity.Contains(phrase, StringComparison.Ordinal)) total += 30;
        if (SearchTextNormalizer.Compact(identity).Contains(SearchTextNormalizer.Compact(phrase), StringComparison.Ordinal)) total += 10;

        return total;
    }

    /// <summary>Relevance for short free-text suggestions (brand/model/trim/vehicle).</summary>
    public static int ScoreText(string? haystack, string? query, int weight = 1)
    {
        var queryTokens = SearchTextNormalizer.Tokenize(ExpandAliases(SearchTextNormalizer.Normalize(query)));
        if (queryTokens.Count == 0) return 0;

        var normalized = SearchTextNormalizer.Normalize(haystack);
        if (string.IsNullOrEmpty(normalized)) return 0;

        var fields = new List<(string Value, int Weight)> { (normalized, weight) };
        var total = 0;
        foreach (var token in queryTokens)
        {
            var score = TokenScore(token, fields);
            if (score == 0) return 0;
            total += score;
        }

        if (normalized.StartsWith(queryTokens[0], StringComparison.Ordinal)) total += 8;
        return total;
    }

    private static int TokenScore(string token, List<(string Value, int Weight)> fields)
    {
        var expansions = ExpandToken(token);
        var best = 0;

        foreach (var expansion in expansions)
        {
            foreach (var (value, weight) in fields)
            {
                var field = SearchTextNormalizer.Normalize(value);
                if (string.IsNullOrEmpty(field)) continue;

                var fieldTokens = field.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                var compact = field.Replace(" ", string.Empty);
                var expansionCompact = expansion.Replace(" ", string.Empty);

                int score;
                if (fieldTokens.Contains(expansion) || fieldTokens.Contains(expansionCompact))
                {
                    score = 40 + weight;                    // exact token
                }
                else if (fieldTokens.Any(t => t.StartsWith(expansion, StringComparison.Ordinal)))
                {
                    score = 32 + weight;                    // token prefix
                }
                else if (field.Contains(expansion, StringComparison.Ordinal) || compact.Contains(expansionCompact, StringComparison.Ordinal))
                {
                    score = 24 + weight;                    // substring
                }
                else if (expansion.Length >= 3 && fieldTokens.Any(t => WithinOneEdit(expansion, t)))
                {
                    score = 14 + weight;                    // one-letter typo
                }
                else if (expansionCompact.Length >= 3 && WithinOneEdit(expansionCompact, compact))
                {
                    score = 12 + weight;
                }
                else
                {
                    continue;
                }

                if (score > best) best = score;
            }
        }

        return best;
    }

    private static IEnumerable<string> ExpandToken(string token)
    {
        yield return token;

        if (AliasMap.TryGetValue(token, out var canonical) && canonical != token)
        {
            yield return canonical;
            foreach (var part in canonical.Split(' ', '-', StringSplitOptions.RemoveEmptyEntries))
            {
                yield return part;
            }
        }
    }

    private static string ExpandAliases(string normalizedQuery)
    {
        if (AliasMap.TryGetValue(normalizedQuery.Trim(), out var canonical)) return canonical;

        var expanded = normalizedQuery;
        // Replace known multi-word aliases inside a longer query ("بی ام و m5 2026").
        foreach (var (alias, canonicalAlias) in Aliases.OrderByDescending(a => a.Alias.Length))
        {
            var normalizedAlias = SearchTextNormalizer.Normalize(alias);
            if (normalizedAlias.Length == 0) continue;
            if (expanded.Contains(normalizedAlias, StringComparison.Ordinal))
            {
                expanded = expanded.Replace(normalizedAlias, canonicalAlias, StringComparison.Ordinal);
            }
        }

        return expanded;
    }

    private static Dictionary<string, string> BuildAliasMap()
    {
        var map = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var (alias, canonical) in Aliases)
        {
            var key = SearchTextNormalizer.Normalize(alias);
            if (key.Length == 0) continue;
            map.TryAdd(key, canonical);
        }

        return map;
    }

    private static IEnumerable<(string Value, int Weight)> Fields(Vehicle v)
    {
        yield return (v.BrandName, 12);
        yield return (v.BrandSlug, 12);
        yield return (v.ModelName, 12);
        yield return (v.ModelSlug, 12);
        yield return (v.Id, 8);

        if (!string.IsNullOrWhiteSpace(v.TrimName)) yield return (v.TrimName, 8);
        if (!string.IsNullOrWhiteSpace(v.TrimSlug)) yield return (v.TrimSlug, 6);
        if (!string.IsNullOrWhiteSpace(v.Generation)) yield return (v.Generation, 4);
        if (!string.IsNullOrWhiteSpace(v.EngineDescription)) yield return (v.EngineDescription, 3);

        yield return (v.BodyType, 3);
        yield return (v.FuelType, 3);
        yield return (v.Transmission, 3);
        yield return (v.Drivetrain, 3);
        yield return (v.ModelYear.ToString(System.Globalization.CultureInfo.InvariantCulture), 3);
    }

    /// <summary>Damerau-Levenshtein distance ≤ 1 (insertion/deletion/substitution/transposition).</summary>
    public static bool WithinOneEdit(string a, string b)
    {
        if (a == b) return true;
        var la = a.Length;
        var lb = b.Length;
        if (Math.Abs(la - lb) > 1) return false;

        if (la == lb)
        {
            var first = -1;
            var second = -1;
            for (var i = 0; i < la; i++)
            {
                if (a[i] == b[i]) continue;
                if (first < 0) first = i;
                else if (second < 0) second = i;
                else return false;
            }

            if (first < 0) return true;               // equal (handled above)
            if (second < 0) return true;              // one substitution
            return second == first + 1                 // one transposition
                && a[first] == b[second]
                && a[second] == b[first];
        }

        // one insertion / deletion
        var shorter = la < lb ? a : b;
        var longer = la < lb ? b : a;
        var si = 0;
        var li = 0;
        var skipped = false;
        while (si < shorter.Length && li < longer.Length)
        {
            if (shorter[si] == longer[li])
            {
                si++;
                li++;
                continue;
            }

            if (skipped) return false;
            skipped = true;
            li++;
        }

        return true;
    }
}
