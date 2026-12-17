using System.Net;
using System.Net.Http.Json;
using Velora.Catalog.Application.Vehicles;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleSeoApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleSeoApiTests));

    [DatabaseFact]
    public async Task Seo_endpoint_returns_honest_vehicle_json_ld_without_price_or_vin()
    {
        using var client = _factory.CreateSecureClient();

        var seo = await client.GetFromJsonAsync<VehicleSeoDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/seo?lang=fa");

        Assert.NotNull(seo);
        Assert.Equal("Vehicle", seo!.JsonLd.GetProperty("@type").GetString());
        Assert.Equal("BMW M5", seo.JsonLd.GetProperty("name").GetString());
        Assert.False(seo.JsonLd.TryGetProperty("offers", out _));
        Assert.False(seo.JsonLd.TryGetProperty("vehicleIdentificationNumber", out _));
        Assert.True(seo.JsonLd.TryGetProperty("image", out var images));
        Assert.True(images.GetArrayLength() >= 1);

        Assert.Equal("BreadcrumbList", seo.BreadcrumbJsonLd.GetProperty("@type").GetString());
        Assert.Contains(seo.Alternates, a => a.Lang == "en" && a.Url.Contains("lang=en"));
        Assert.Contains(seo.Alternates, a => a.Lang == "fa" && a.Url.Contains("lang=fa"));
        Assert.Contains(seo.Alternates, a => a.Lang == "x-default" && a.Url.Contains("lang=fa"));
        Assert.EndsWith("/vehicles/bmw-m5-g90-2026", seo.CanonicalUrl);
    }

    [DatabaseFact]
    public async Task Seo_endpoint_404s_for_unknown_vehicle()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/seo");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task Sitemap_contains_existing_routes_with_hreflang_and_cache_header()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/catalog/seo/sitemap.xml?lang=fa");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("text/xml", response.Content.Headers.ContentType?.MediaType ?? string.Empty);
        Assert.Contains("max-age=300", response.Headers.CacheControl?.ToString() ?? string.Empty);

        var xml = await response.Content.ReadAsStringAsync();
        Assert.Contains("<urlset", xml);
        Assert.Contains("/vehicles/bmw-m5-g90-2026", xml);
        // Public Commerce listings are contributed read-only so the API sitemap matches prerendered routes.
        Assert.Contains("/listings/lst_bmw-m5-g90-2026", xml);
        Assert.DoesNotContain("/listings/bmw-m5-g90-2026<", xml);
        Assert.Contains("hreflang=\"fa\"", xml);
        Assert.Contains("hreflang=\"en\"", xml);
        Assert.DoesNotContain("/brands/", xml);
        Assert.DoesNotContain("/admin", xml);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
