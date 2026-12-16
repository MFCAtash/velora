using System.Net.Http.Json;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// ADR-005 two-phase search: a broad query ranks a bounded candidate set and reports the cap
/// honestly (never a misleading exact total), while a selective query keeps an exact total and
/// is not marked as capped.
/// </summary>
[DatabaseReset]
public sealed class CatalogSearchCappedTotalApiTests : IAsyncDisposable
{
    private const int CandidateCap = 2;

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateWithCandidateCap(typeof(CatalogSearchCappedTotalApiTests), CandidateCap);

    [DatabaseFact]
    public async Task Broad_query_reports_the_candidate_cap_instead_of_a_full_count()
    {
        using var client = _factory.CreateSecureClient();
        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?search=BMW&page=1&pageSize=24");

        Assert.NotNull(page);
        Assert.True(page!.TotalCapped);
        Assert.Equal(CandidateCap, page.TotalCount);
        Assert.Equal(CandidateCap, page.Items.Count);
        Assert.False(page.HasNext);
    }

    [DatabaseFact]
    public async Task Selective_query_keeps_an_exact_total_and_is_not_capped()
    {
        using var client = _factory.CreateSecureClient();
        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?search=BNW%20M5&page=1&pageSize=24");

        Assert.NotNull(page);
        Assert.False(page!.TotalCapped);
        Assert.Equal(1, page.TotalCount);
        Assert.Single(page.Items);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
