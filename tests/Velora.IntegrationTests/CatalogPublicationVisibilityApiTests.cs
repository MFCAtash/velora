using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// ADR-027 public visibility on the real PostgreSQL pipeline: with the production policy on, the
/// anonymous catalog (list, search, suggestions, detail, facets, sitemap) exposes only Published
/// vehicles and never Archived ones.
/// </summary>
[DatabaseReset]
public sealed class CatalogPublicationVisibilityApiTests : IAsyncDisposable
{
    private const string DraftVehicleId = "bmw-m4-competition-2026";
    private const string VehicleToPublishId = "bmw-m5-g90-2026";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateWithPublicationFilter(typeof(CatalogPublicationVisibilityApiTests));

    [DatabaseFact]
    public async Task Seeded_vehicles_are_drafts_so_public_reads_stay_empty()
    {
        using (var dbScope = _factory.Services.CreateScope())
        {
            var db = dbScope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var statuses = await db.Vehicles.AsNoTracking()
                .Select(vehicle => vehicle.PublicationStatus)
                .ToListAsync();

            Assert.NotEmpty(statuses);
            Assert.All(statuses, status => Assert.Equal(PublicationStatus.Draft, status));
        }

        using var client = _factory.CreateSecureClient();

        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?page=1&pageSize=30");
        Assert.NotNull(page);
        Assert.Equal(0, page!.TotalCount);
        Assert.Empty(page.Items);

        var detail = await client.GetAsync($"/api/v1/catalog/vehicles/{VehicleToPublishId}");
        Assert.Equal(HttpStatusCode.NotFound, detail.StatusCode);

        var suggestions = await client.GetFromJsonAsync<List<VehicleSuggestionDto>>(
            "/api/v1/catalog/vehicles/search/suggestions?q=BMW%20M5&limit=8");
        Assert.NotNull(suggestions);
        Assert.Empty(suggestions!);

        var facets = await client.GetFromJsonAsync<VehicleFacetsDto>("/api/v1/catalog/facets");
        Assert.NotNull(facets);
        Assert.Empty(facets!.Brands);

        var sitemap = await client.GetStringAsync("/api/v1/catalog/seo/sitemap.xml");
        Assert.DoesNotContain("/vehicles/", sitemap, StringComparison.Ordinal);
    }

    [DatabaseFact]
    public async Task Publishing_one_vehicle_exposes_only_that_vehicle()
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();

            var vehicle = await db.Vehicles.FirstAsync(entry => entry.Id == VehicleToPublishId);
            Assert.True(vehicle.SubmitForReview(clock).IsSuccess);
            Assert.True(vehicle.Publish(clock).IsSuccess);
            await db.SaveChangesAsync();
        }

        using var client = _factory.CreateSecureClient();

        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?page=1&pageSize=30");
        Assert.NotNull(page);
        Assert.Equal(1, page!.TotalCount);
        Assert.Equal(VehicleToPublishId, Assert.Single(page.Items).Id);

        var detail = await client.GetAsync($"/api/v1/catalog/vehicles/{VehicleToPublishId}");
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);

        var stillDraft = await client.GetAsync($"/api/v1/catalog/vehicles/{DraftVehicleId}");
        Assert.Equal(HttpStatusCode.NotFound, stillDraft.StatusCode);
    }

    [DatabaseFact]
    public async Task Published_vehicle_without_media_stays_off_public_surfaces()
    {
        const string mediaLessVehicleId = "bmw-x7-2026";

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();

            foreach (var vehicleId in new[] { VehicleToPublishId, mediaLessVehicleId })
            {
                var vehicle = await db.Vehicles
                    .Include(entry => entry.Media)
                    .FirstAsync(entry => entry.Id == vehicleId);
                if (vehicleId == mediaLessVehicleId)
                {
                    db.VehicleMedia.RemoveRange(vehicle.Media);
                }

                Assert.True(vehicle.SubmitForReview(clock).IsSuccess);
                Assert.True(vehicle.Publish(clock).IsSuccess);
            }

            await db.SaveChangesAsync();
        }

        using var client = _factory.CreateSecureClient();

        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?page=1&pageSize=30");
        Assert.NotNull(page);
        Assert.Equal(1, page!.TotalCount);
        Assert.Equal(VehicleToPublishId, Assert.Single(page.Items).Id);

        var search = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?search=BMW&page=1&pageSize=30");
        Assert.NotNull(search);
        Assert.Equal(1, search!.TotalCount);
        Assert.Equal(VehicleToPublishId, Assert.Single(search.Items).Id);

        Assert.Equal(
            HttpStatusCode.NotFound,
            (await client.GetAsync($"/api/v1/catalog/vehicles/{mediaLessVehicleId}")).StatusCode);

        var sitemap = await client.GetStringAsync("/api/v1/catalog/seo/sitemap.xml");
        Assert.DoesNotContain($"/vehicles/{mediaLessVehicleId}", sitemap, StringComparison.Ordinal);
        Assert.Contains($"/vehicles/{VehicleToPublishId}", sitemap, StringComparison.Ordinal);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
