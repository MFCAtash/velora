using System.Net.Http.Json;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// I-13 structured search against real PostgreSQL: <c>model</c>, <c>year</c> and
/// <c>transmission</c> filters on the facet path and on the search read-model path
/// (ADR-032), including their combination. Price is never a Catalog filter (ADR-006).
/// </summary>
[DatabaseReset]
public sealed class CatalogVehicleStructuredFilterApiTests : IAsyncDisposable
{
    private const string KnownVehicleId = "bmw-m5-g90-2026";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleStructuredFilterApiTests));

    [DatabaseFact]
    public async Task Model_filter_matches_slug_and_name_case_insensitively()
    {
        using var client = _factory.CreateSecureClient();

        var bySlug = await GetPageAsync(client, "model=m5&pageSize=100");
        Assert.Equal([KnownVehicleId], bySlug.Items.Select(item => item.Id).ToArray());
        Assert.All(bySlug.Items, item => Assert.Equal("M5", item.ModelName));

        var byName = await GetPageAsync(client, "model=M5&pageSize=100");
        Assert.Equal([KnownVehicleId], byName.Items.Select(item => item.Id).ToArray());
    }

    [DatabaseFact]
    public async Task Year_filter_is_exact_and_returns_no_items_for_an_absent_year()
    {
        using var client = _factory.CreateSecureClient();

        var current = await GetPageAsync(client, "year=2026&pageSize=100");
        Assert.NotEmpty(current.Items);
        Assert.All(current.Items, item => Assert.Equal(2026, item.ModelYear));
        Assert.Contains(current.Items, item => item.Id == KnownVehicleId);

        var absent = await GetPageAsync(client, "year=1999&pageSize=100");
        Assert.Empty(absent.Items);
        Assert.Equal(0, absent.TotalCount);
    }

    [DatabaseFact]
    public async Task Transmission_filter_uses_canonical_kinds_on_the_facet_path()
    {
        using var client = _factory.CreateSecureClient();

        var singleSpeed = await GetPageAsync(client, "transmission=single-speed&pageSize=100");
        Assert.NotEmpty(singleSpeed.Items);
        Assert.All(singleSpeed.Items, item => Assert.Equal("single-speed", item.Transmission));
        Assert.DoesNotContain(singleSpeed.Items, item => item.Id == KnownVehicleId);

        var dualClutch = await GetPageAsync(client, "transmission=dual-clutch&pageSize=100");
        Assert.NotEmpty(dualClutch.Items);
        Assert.Contains(dualClutch.Items, item => item.Id == KnownVehicleId);
        Assert.DoesNotContain(dualClutch.Items, item => item.Id == "tesla-model-3");
    }

    [DatabaseFact]
    public async Task Search_read_model_path_honours_structured_filters_and_their_combination()
    {
        using var client = _factory.CreateSecureClient();

        var combined = await GetPageAsync(
            client,
            "search=bmw&model=m5&year=2026&transmission=dual-clutch&pageSize=100");
        Assert.Equal([KnownVehicleId], combined.Items.Select(item => item.Id).ToArray());

        var modelOnly = await GetPageAsync(client, "search=bmw&model=m4&pageSize=100");
        Assert.NotEmpty(modelOnly.Items);
        Assert.All(modelOnly.Items, item => Assert.Equal("m4", item.ModelSlug));

        // No BMW in the seed is single-speed, so the structured filter must narrow the
        // broad text search to an honest empty result instead of falling back to "bmw".
        var contradictory = await GetPageAsync(client, "search=bmw&transmission=single-speed&pageSize=100");
        Assert.Empty(contradictory.Items);
        Assert.Equal(0, contradictory.TotalCount);

        var wrongYear = await GetPageAsync(client, "search=bmw&year=2025&pageSize=100");
        Assert.Empty(wrongYear.Items);
        Assert.Equal(0, wrongYear.TotalCount);
    }

    private static async Task<PagedResult<VehicleCardDto>> GetPageAsync(HttpClient client, string query)
    {
        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            $"/api/v1/catalog/vehicles?{query}&page=1");
        Assert.NotNull(page);
        return page!;
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
