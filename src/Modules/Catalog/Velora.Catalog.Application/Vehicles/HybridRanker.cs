namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Deterministic lexical + character-trigram fusion (ADR-032, hybrid search). Both ranked lists
/// are merged with Reciprocal Rank Fusion (RRF, k=60) instead of adding incomparable raw scores,
/// so a strong exact lexical match cannot be outvoted by a long tail of fuzzy trigram matches.
/// Trigrams are computed over the normalized search text; no embeddings, external model or user
/// data leave the process. PostgreSQL uses the same RRF formula in SQL (VehicleSearchSql).
/// </summary>
public static class HybridRanker
{
    public const int DefaultK = 60;
    public const double TrigramMinSimilarity = 0.30;

    /// <summary>
    /// Fuses a lexical ranking and a trigram ranking. An item appearing in only one list still
    /// receives its reciprocal-rank contribution, which keeps typo-only matches discoverable
    /// while ranking exact lexical matches first when both lists agree.
    /// </summary>
    public static IReadOnlyList<T> Fuse<T>(
        IReadOnlyList<T> lexical,
        IReadOnlyList<T> trigram,
        Func<T, string> key,
        int k = DefaultK)
    {
        ArgumentNullException.ThrowIfNull(lexical);
        ArgumentNullException.ThrowIfNull(trigram);
        ArgumentNullException.ThrowIfNull(key);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(k);

        var scores = new Dictionary<string, double>(StringComparer.Ordinal);
        var items = new Dictionary<string, T>(StringComparer.Ordinal);

        AddRanks(lexical);
        AddRanks(trigram);

        return items.Values
            .OrderByDescending(item => scores[key(item)])
            .ThenBy(item => key(item), StringComparer.Ordinal)
            .ToList();

        void AddRanks(IReadOnlyList<T> list)
        {
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var rank = 0;
            foreach (var item in list)
            {
                var id = key(item);
                // duplicates within one list must not inflate the score or consume rank, but the
                // same id from the other list still contributes its reciprocal-rank vote.
                if (!seen.Add(id)) continue;
                rank++;
                items.TryAdd(id, item);
                scores[id] = scores.GetValueOrDefault(id) + (1.0 / (k + rank));
            }
        }
    }

    /// <summary>Character-trigram Dice similarity in [0,1]; symmetric and Unicode-safe.</summary>
    public static double TrigramSimilarity(string? left, string? right)
    {
        var a = SearchTextNormalizer.Normalize(left);
        var b = SearchTextNormalizer.Normalize(right);
        if (a.Length == 0 || b.Length == 0) return 0;
        if (string.Equals(a, b, StringComparison.Ordinal)) return 1;

        var leftTrigrams = Trigrams(a);
        var rightTrigrams = Trigrams(b);
        if (leftTrigrams.Count == 0 || rightTrigrams.Count == 0) return 0;

        var overlap = 0;
        foreach (var trigram in leftTrigrams)
        {
            if (rightTrigrams.Contains(trigram)) overlap++;
        }

        return (2.0 * overlap) / (leftTrigrams.Count + rightTrigrams.Count);
    }

    private static HashSet<string> Trigrams(string value)
    {
        var set = new HashSet<string>(StringComparer.Ordinal);
        if (value.Length < 3)
        {
            set.Add(value);
            return set;
        }

        for (var index = 0; index <= value.Length - 3; index++)
        {
            set.Add(value.Substring(index, 3));
        }

        return set;
    }
}
