using Velora.Catalog.Application.Vehicles;

namespace Velora.UnitTests.Catalog;

/// <summary>
/// Smart Search P0 backend guarantees: RRF fusion is deterministic, trigram similarity is
/// symmetric and bounded, and the aggregate no-result metric stores only a hash + normalized
/// query (no user/session/IP data and bounded length).
/// </summary>
public sealed class HybridSearchTests
{
    [Fact]
    public void TrigramSimilarity_IsSymmetric_Bounded_And_RewardsNearMatches()
    {
        Assert.Equal(1d, HybridRanker.TrigramSimilarity("BMW M5", "bmw m5"));
        Assert.Equal(
            HybridRanker.TrigramSimilarity("bmw m5", "bmw m4"),
            HybridRanker.TrigramSimilarity("bmw m4", "bmw m5"));
        Assert.True(HybridRanker.TrigramSimilarity("bmw m5", "bmw m4") > HybridRanker.TrigramSimilarity("bmw m5", "tesla model 3"));
        Assert.InRange(HybridRanker.TrigramSimilarity("", "bmw"), 0d, 1d);
        Assert.InRange(HybridRanker.TrigramSimilarity("a", "a"), 0d, 1d);
    }

    [Fact]
    public void Fuse_BoostsItemsAgreeingInBothLists_AndKeepsSingleListItems()
    {
        var lexical = new[] { "alpha", "beta", "gamma" };
        var trigram = new[] { "beta", "delta", "alpha" };

        var fused = HybridRanker.Fuse(lexical, trigram, item => item);

        // beta appears high in both lists (rank 2 lexical + rank 1 trigram); alpha is rank 1 + 3.
        Assert.Equal("beta", fused[0]);
        Assert.Equal("alpha", fused[1]);
        Assert.Contains("gamma", fused);
        Assert.Contains("delta", fused);
        Assert.Equal(fused.Count, fused.Distinct().Count());
    }

    [Fact]
    public void Fuse_IsDeterministic_AndDoesNotDoubleCountDuplicateIds()
    {
        var lexical = new[] { "a", "a", "b" };
        var trigram = new[] { "b", "b" };
        var fused = HybridRanker.Fuse(lexical, trigram, item => item);
        Assert.Equal(["b", "a"], fused);
    }

    [Fact]
    public void NoResultMetric_NormalizesAndHashes_AndRejectsShortQueries()
    {
        var now = new DateTimeOffset(2026, 12, 31, 0, 0, 0, TimeSpan.Zero);
        Assert.Null(SearchNoResultMetric.Create(" ", now));
        Assert.Null(SearchNoResultMetric.Create("x", now));

        var first = SearchNoResultMetric.Create("  BMW   M5  ", now);
        var second = SearchNoResultMetric.Create("bmw m5", now);
        Assert.NotNull(first);
        Assert.NotNull(second);
        Assert.Equal(first.QueryHash, second.QueryHash);
        Assert.Equal("bmw m5", first.QueryText);
        Assert.Equal(64, first.QueryHash.Length);
        Assert.Equal(first.QueryHash, second.QueryHash);
    }

    [Fact]
    public void NoResultMetric_BoundsQueryText_WithoutThrowing()
    {
        var now = DateTimeOffset.UtcNow;
        var longQuery = new string('a', 500);
        var metric = SearchNoResultMetric.Create(longQuery, now);
        Assert.NotNull(metric);
        Assert.Equal(SearchNoResultMetric.MaxQueryLength, metric.QueryText.Length);
    }
}
