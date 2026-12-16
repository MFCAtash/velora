using System.Text.Json;
using Velora.Catalog.Application.Vehicles;

namespace Velora.UnitTests.Catalog;

/// <summary>
/// Drift guard for the search PoC query set (docs/poc, ADR-005). The 30 <c>raw</c> queries in
/// <c>tools/search-poc/queries.json</c> carry the exact normalized text and tsquery the PostgreSQL
/// read path must build; this test recomputes both from <see cref="VehicleSearchQuery"/> so a change
/// to normalization, aliases or one-edit correction cannot silently invalidate the measured PoC.
/// </summary>
public sealed class SearchQueryVocabularyDriftTests
{
    private static readonly JsonDocument QuerySet = LoadQuerySet();

    private static JsonDocument LoadQuerySet()
    {
        var path = Path.Combine(AppContext.BaseDirectory, "SearchPoC", "queries.json");
        Assert.True(File.Exists(path), $"PoC query set not copied to output: {path}");
        return JsonDocument.Parse(File.ReadAllText(path));
    }

    public static TheoryData<string> QueryIds()
    {
        var data = new TheoryData<string>();
        foreach (var query in QuerySet.RootElement.GetProperty("queries").EnumerateArray())
        {
            data.Add(query.GetProperty("id").GetString()!);
        }

        return data;
    }

    [Fact]
    public void Query_set_has_the_documented_thirty_queries()
    {
        Assert.Equal(30, QuerySet.RootElement.GetProperty("queries").GetArrayLength());
        Assert.Equal(0.8, QuerySet.RootElement.GetProperty("thresholds").GetProperty("precision@10").GetDouble());
        Assert.Equal(0.9, QuerySet.RootElement.GetProperty("thresholds").GetProperty("recall@20").GetDouble());
    }

    [Theory]
    [MemberData(nameof(QueryIds))]
    public void Normalized_text_and_tsquery_match_the_application_builder(string id)
    {
        var entry = QuerySet.RootElement.GetProperty("queries").EnumerateArray()
            .Single(query => query.GetProperty("id").GetString() == id);

        var raw = entry.GetProperty("raw").GetString()!;
        var (normalized, tsQuery) = VehicleSearchQuery.Describe(raw);

        Assert.Equal(entry.GetProperty("normalized").GetString(), normalized);
        Assert.Equal(entry.GetProperty("tsquery").GetString(), tsQuery);
    }

    [Theory]
    [MemberData(nameof(QueryIds))]
    public void Every_query_declares_ground_truth_ids(string id)
    {
        var entry = QuerySet.RootElement.GetProperty("queries").EnumerateArray()
            .Single(query => query.GetProperty("id").GetString() == id);

        Assert.NotEmpty(entry.GetProperty("expected").EnumerateArray());
        Assert.NotEmpty(entry.GetProperty("kind").GetString()!);
    }
}
