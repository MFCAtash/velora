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
/// ADR-032 catalog search read model against real PostgreSQL: full coverage after seed,
/// in-transaction sync on vehicle writes and the SQL read path actually serving search.
/// </summary>
[DatabaseReset]
public sealed class CatalogVehicleSearchReadModelApiTests : IAsyncDisposable
{
    private const string KnownVehicleId = "bmw-m5-g90-2026";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleSearchReadModelApiTests));

    [DatabaseFact]
    public async Task Read_model_has_one_document_per_vehicle_after_seed()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var vehicleIds = await db.Vehicles.AsNoTracking().Select(vehicle => vehicle.Id).ToListAsync();
        var documentIds = await db.VehicleSearchDocuments.AsNoTracking()
            .Select(document => document.VehicleId)
            .ToListAsync();

        Assert.NotEmpty(vehicleIds);
        Assert.Equal(vehicleIds.Count, documentIds.Count);
        Assert.Empty(vehicleIds.Except(documentIds, StringComparer.Ordinal));

        var document = await db.VehicleSearchDocuments.AsNoTracking()
            .SingleAsync(entry => entry.VehicleId == KnownVehicleId);

        // The brand alias «بی ام و» is part of the document text, so Persian queries match.
        Assert.Contains(
            SearchTextNormalizer.Normalize("بی ام و"),
            document.SearchText,
            StringComparison.Ordinal);
        Assert.Contains("bmw", document.SearchText, StringComparison.Ordinal);
    }

    [DatabaseFact]
    public async Task Vehicle_update_refreshes_the_read_model_in_the_same_transaction()
    {
        const string sentinel = "zzsentinel42";
        var normalizedSentinel = SearchTextNormalizer.Normalize(sentinel);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();

            var vehicle = await db.Vehicles.Include(entry => entry.Media)
                .SingleAsync(entry => entry.Id == KnownVehicleId);
            vehicle.Apply(SnapshotWithEngine(vehicle, sentinel), clock);
            await db.SaveChangesAsync();

            var document = await db.VehicleSearchDocuments.AsNoTracking()
                .SingleAsync(entry => entry.VehicleId == KnownVehicleId);

            Assert.Contains(normalizedSentinel, document.SearchText, StringComparison.Ordinal);

            // PostgreSQL timestamptz keeps microseconds; the in-memory clock keeps 100 ns ticks,
            // so compare within one microsecond.
            Assert.Equal(vehicle.UpdatedAt, document.UpdatedAt, TimeSpan.FromTicks(10));
        }

        // The query path must surface the refreshed document.
        using var client = _factory.CreateSecureClient();
        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            $"/api/v1/catalog/vehicles?search={sentinel}&page=1&pageSize=10");

        Assert.NotNull(page);
        Assert.Contains(page!.Items, item => item.Id == KnownVehicleId);
    }

    [DatabaseFact]
    public async Task Search_is_served_from_the_read_model_not_the_vehicles_table()
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

            Assert.True(await db.Vehicles.AnyAsync(entry => entry.Id == KnownVehicleId));

            var removed = await db.Database.ExecuteSqlRawAsync(
                "DELETE FROM catalog.vehicle_search_documents WHERE vehicle_id = {0}", KnownVehicleId);
            Assert.Equal(1, removed);
        }

        using var client = _factory.CreateSecureClient();
        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            "/api/v1/catalog/vehicles?search=BMW%20M5&page=1&pageSize=30");

        Assert.NotNull(page);
        Assert.DoesNotContain(page!.Items, item => item.Id == KnownVehicleId);
    }

    [DatabaseFact]
    public async Task Similar_vehicles_are_ranked_by_taxonomy_and_exclude_the_source()
    {
        using var client = _factory.CreateSecureClient();
        var similar = await client.GetFromJsonAsync<List<VehicleCardDto>>(
            $"/api/v1/catalog/vehicles/{KnownVehicleId}/similar?limit=6");

        Assert.NotNull(similar);
        Assert.NotEmpty(similar!);
        Assert.DoesNotContain(similar!, item => item.Id == KnownVehicleId);
        Assert.Equal(similar!.Count, similar.Select(item => item.Id).Distinct(StringComparer.Ordinal).Count());

        // Unknown ids use the same 404 contract as public detail (no existence leak).
        using var response = await client.GetAsync("/api/v1/catalog/vehicles/does-not-exist/similar");
        Assert.Equal(System.Net.HttpStatusCode.NotFound, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Zero_result_search_is_aggregated_without_user_data()
    {
        using var client = _factory.CreateSecureClient();
        const string query = "zzzz-no-such-car-42";
        var page = await client.GetFromJsonAsync<PagedResult<VehicleCardDto>>(
            $"/api/v1/catalog/vehicles?search={query}&page=1&pageSize=10");
        Assert.NotNull(page);
        Assert.Equal(0, page!.TotalCount);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var rows = await db.SearchNoResultAggregates.AsNoTracking()
            .Where(row => row.QueryText == query)
            .ToListAsync();

        var row = Assert.Single(rows);
        Assert.Equal(1, row.Count);
        Assert.Equal(64, row.QueryHash.Length);
    }

    private static VehicleSnapshot SnapshotWithEngine(Vehicle vehicle, string engineDescription) =>
        new(
            vehicle.Id,
            vehicle.BrandSlug,
            vehicle.BrandName,
            vehicle.ModelSlug,
            vehicle.ModelName,
            vehicle.Generation,
            vehicle.GenerationYearFrom,
            vehicle.TrimSlug,
            vehicle.TrimName,
            vehicle.ModelYear,
            vehicle.BodyType,
            vehicle.FuelType,
            vehicle.Transmission,
            vehicle.Drivetrain,
            engineDescription,
            vehicle.EngineDisplacementCc,
            vehicle.PowerHp,
            vehicle.TorqueNm,
            vehicle.Acceleration0To100S,
            vehicle.TopSpeedKph,
            vehicle.AvailabilityStatus,
            vehicle.Location,
            vehicle.SpecsJson,
            vehicle.ProvenanceJson,
            vehicle.VerificationStatus,
            vehicle.Media.ToList());

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
