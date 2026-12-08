using System.Net;
using System.Net.Http.Json;
using System.Text;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>Phase 4 Search + Compare + Engagement: real PostgreSQL + HTTP contract. No PII, no invented data.</summary>
[DatabaseReset]
public sealed class Phase4DiscoveryTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(Phase4DiscoveryTests));

    [DatabaseFact]
    public async Task Search_PersianBmwAlias_OneLetterTypo_AndFilters_ReturnVerifiedCatalog()
    {
        using var client = _factory.CreateSecureClient();

        var persianBmw = Uri.EscapeDataString("بی ام و");
        var aliasPage = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            $"/api/v1/catalog/vehicles?search={persianBmw}&page=1&pageSize=30");
        Assert.NotNull(aliasPage);
        Assert.Contains(aliasPage!.Items, v => v.BrandName == "BMW");
        Assert.True(aliasPage.TotalCount >= 1);

        var typoPage = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?search=BNW%20M5&page=1&pageSize=30");
        Assert.NotNull(typoPage);
        Assert.Contains(typoPage!.Items, v => v.BrandSlug == "bmw" && v.ModelSlug == "m5");

        var filtered = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?search=BMW&bodyType=SUV&page=1&pageSize=30");
        Assert.NotNull(filtered);
        Assert.All(filtered!.Items, v => Assert.Contains("SUV", v.BodyType, StringComparison.OrdinalIgnoreCase));
    }

    [DatabaseFact]
    public async Task Suggestions_Autocomplete_ReturnsBrandModelTrimVehicle_WithoutPriceListingVin()
    {
        using var client = _factory.CreateSecureClient();

        var suggestions = await client.GetFromJsonAsync<IReadOnlyList<VehicleSuggestionDto>>(
            "/api/v1/catalog/vehicles/search/suggestions?q=BMW%20M5&limit=8");
        Assert.NotNull(suggestions);
        Assert.NotEmpty(suggestions!);
        Assert.Contains(suggestions!, s => s.Kind == "vehicle");
        Assert.Contains(suggestions!, s => s.Kind == "model" || s.Kind == "trim" || s.Kind == "brand");

        var json = await client.GetStringAsync("/api/v1/catalog/vehicles/search/suggestions?q=BMW&limit=8");
        Assert.DoesNotContain("vin", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("listing", json, StringComparison.OrdinalIgnoreCase);   // VIN/listing blocked by ADR-006
        Assert.DoesNotContain("price", json, StringComparison.OrdinalIgnoreCase);
    }

    [DatabaseFact]
    public async Task Engagement_Record_WithCsrf_AppendOnly_Summary_AndRejectsInvalidTypes()
    {
        using var client = _factory.CreateSecureClient();

        var before = await client.GetFromJsonAsync<EngagementSummary>("/api/v1/catalog/engagement/summary?days=1");
        Assert.NotNull(before);

        var record = await PostEngagementAsync(client, new
        {
            eventType = "View",
            vehicleId = "bmw-m5-g90-2026",
            resultCount = (int?)null,
        });
        Assert.Equal(HttpStatusCode.NoContent, record.StatusCode);

        var summary = await client.GetFromJsonAsync<EngagementSummary>("/api/v1/catalog/engagement/summary?days=1");
        Assert.NotNull(summary);
        Assert.True(summary!.TotalEvents >= before!.TotalEvents + 1);
        Assert.Contains(summary.ByType, t => t.EventType == "View" && t.Count >= 1);
        Assert.Contains(summary.TopVehicles, v => v.VehicleId == "bmw-m5-g90-2026" && v.Count >= 1);

        var invalid = await PostEngagementAsync(client, new { eventType = "Evil", vehicleId = (string?)null, resultCount = (int?)null });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);

        var invalidVehicle = await PostEngagementAsync(client, new { eventType = "View", vehicleId = "bad id;DROP", resultCount = (int?)null });
        Assert.Equal(HttpStatusCode.BadRequest, invalidVehicle.StatusCode);
    }

    [DatabaseFact]
    public async Task Engagement_Rejects_MissingCsrf()
    {
        using var client = _factory.CreateSecureClient();

        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/engagement")
        {
            Content = new StringContent("{\"eventType\":\"View\",\"vehicleId\":\"bmw-m5-g90-2026\",\"resultCount\":null}", Encoding.UTF8, "application/json"),
        };
        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private static async Task<HttpResponseMessage> PostEngagementAsync(HttpClient client, object body)
    {
        var tokenResponse = await client.GetAsync("/api/v1/auth/antiforgery");
        tokenResponse.EnsureSuccessStatusCode();
        var token = await tokenResponse.Content.ReadFromJsonAsync<CsrfToken>();
        Assert.NotNull(token);

        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/engagement")
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(token!.HeaderName, token.Token);
        return await client.SendAsync(request);
    }

    private sealed record CsrfToken(string Token, string HeaderName);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
