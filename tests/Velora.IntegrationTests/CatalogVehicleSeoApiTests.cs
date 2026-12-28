using System.Net;
using System.Net.Http.Json;
using System.Xml.Linq;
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
        Assert.Contains(seo.Alternates, a => a.Lang == "en" && a.Url.EndsWith("/en/vehicles/bmw-m5-g90-2026"));
        Assert.Contains(seo.Alternates, a => a.Lang == "fa" && a.Url.EndsWith("/vehicles/bmw-m5-g90-2026") && !a.Url.Contains("/en/"));
        Assert.Contains(seo.Alternates, a => a.Lang == "x-default" && a.Url.EndsWith("/vehicles/bmw-m5-g90-2026"));
        Assert.EndsWith("/vehicles/bmw-m5-g90-2026", seo.CanonicalUrl);
        Assert.DoesNotContain("lang=", seo.CanonicalUrl);
        Assert.All(seo.Alternates, a => Assert.DoesNotContain("lang=", a.Url));

        // English uses independent `/en` URLs (ADR-003): canonical, @id, breadcrumb and alternates.
        var englishSeo = await client.GetFromJsonAsync<VehicleSeoDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/seo?lang=en");

        Assert.NotNull(englishSeo);
        Assert.EndsWith("/en/vehicles/bmw-m5-g90-2026", englishSeo!.CanonicalUrl);
        Assert.Equal(englishSeo.CanonicalUrl, englishSeo.JsonLd.GetProperty("@id").GetString());
        Assert.Equal(
            englishSeo.CanonicalUrl,
            englishSeo.BreadcrumbJsonLd.GetProperty("itemListElement")[2].GetProperty("item").GetString());
        Assert.Contains(englishSeo.Alternates, a => a.Lang == "en" && a.Url == englishSeo.CanonicalUrl);
        Assert.Contains(englishSeo.Alternates, a => a.Lang == "fa" && a.Url.EndsWith("/vehicles/bmw-m5-g90-2026") && !a.Url.Contains("/en/"));
        Assert.Contains(englishSeo.Alternates, a => a.Lang == "x-default" && a.Url.EndsWith("/vehicles/bmw-m5-g90-2026"));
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
        Assert.Contains("hreflang=\"x-default\"", xml);
        Assert.DoesNotContain("?lang=", xml);
        Assert.DoesNotContain("/brands/", xml);
        Assert.DoesNotContain("/admin", xml);
        // Wave 1.5: public compare and Content routes contributed by the host match the
        // prerendered/public sitemap contract without Catalog referencing Content.
        Assert.Contains("/compare", xml);
        Assert.Contains("/articles/trim-comparison-guide", xml);
        Assert.Contains("/offline", xml);

        // Each logical route is listed once per locale (fa root + en `/en`) with reciprocal hreflang.
        var document = XDocument.Parse(xml);
        var urls = document.Root!.Elements().Where(e => e.Name.LocalName == "url").ToList();
        var locs = urls.Select(u => u.Elements().First(e => e.Name.LocalName == "loc").Value).ToList();
        Assert.Equal(locs.Count, locs.Distinct().Count());
        Assert.Equal(0, locs.Count(loc => loc.Contains("?lang=")));
        Assert.Contains(locs, loc => loc.EndsWith("/en/vehicles/bmw-m5-g90-2026"));
        Assert.Contains(locs, loc => loc.EndsWith("/en/listings/lst_bmw-m5-g90-2026"));
        Assert.Contains(locs, loc => loc.EndsWith("/vehicles/bmw-m5-g90-2026") && !loc.Contains("/en/"));
        Assert.Contains(locs, loc => loc.EndsWith("/en") && !loc.EndsWith("/en/vehicles/bmw-m5-g90-2026"));
        var vehicleUrl = urls.First(u => u.Elements().First(e => e.Name.LocalName == "loc").Value.EndsWith("/en/vehicles/bmw-m5-g90-2026"));
        var alternates = vehicleUrl.Elements().Where(e => e.Name.LocalName == "link")
            .ToDictionary(
                e => e.Attribute("hreflang")!.Value,
                e => e.Attribute("href")!.Value);
        Assert.EndsWith("/en/vehicles/bmw-m5-g90-2026", alternates["en"]);
        Assert.EndsWith("/vehicles/bmw-m5-g90-2026", alternates["fa"]);
        Assert.DoesNotContain("/en/", alternates["fa"]);
        Assert.Equal(alternates["fa"], alternates["x-default"]);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
