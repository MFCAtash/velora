using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleFeaturesApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleFeaturesApiTests));

    [DatabaseFact]
    public async Task Features_endpoint_returns_typed_features_with_categories_and_provenance()
    {
        using var client = _factory.CreateSecureClient();

        var features = await client.GetFromJsonAsync<IReadOnlyList<VehicleFeatureDto>>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/features");

        Assert.NotNull(features);
        Assert.True(features!.Count >= 30);
        Assert.All(features, feature => Assert.Equal("Unverified", feature.VerificationStatus));
        Assert.All(features, feature => Assert.False(string.IsNullOrWhiteSpace(feature.SourceName)));
        Assert.All(features, feature => Assert.NotEmpty(feature.Categories));

        var heatedSeats = Assert.Single(features, feature => feature.Name == "Heated seats");
        Assert.Equal("Standard", heatedSeats.Kind);
        Assert.Contains("seats", heatedSeats.Categories);
        Assert.Contains("comfort", heatedSeats.Categories);

        var carbonBrakes = Assert.Single(features, feature => feature.Name == "Carbon-ceramic brakes");
        Assert.Equal("Option", carbonBrakes.Kind);
        Assert.Contains("brakes", carbonBrakes.Categories);

        var driversPackages = features
            .Where(feature => feature.Name == "M Driver's Package")
            .ToArray();
        Assert.Equal(2, driversPackages.Length);
        Assert.Contains(driversPackages, feature => feature.Kind == "Option");
        Assert.Contains(driversPackages, feature => feature.Kind == "Package");
        Assert.Contains("VELOXIA", driversPackages[0].SourceName!, StringComparison.Ordinal);

        Assert.Equal("Standard", features[0].Kind);
        Assert.Equal("Package", features[^1].Kind);
    }

    [DatabaseFact]
    public async Task Features_endpoint_404s_for_unknown_vehicle()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/features");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task Vehicle_without_spec_file_has_no_features_but_detail_still_works()
    {
        using var client = _factory.CreateSecureClient();

        var features = await client.GetFromJsonAsync<IReadOnlyList<VehicleFeatureDto>>(
            "/api/v1/catalog/vehicles/tesla-model-s-plaid-2026/features");

        Assert.NotNull(features);
        Assert.Empty(features!);

        var detail = await client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.NotNull(detail);
        Assert.True(detail!.Specs.TryGetProperty("features", out var rawFeatures));
        Assert.True(rawFeatures.GetArrayLength() >= 30);
    }

    [DatabaseFact]
    public async Task Importer_feature_sync_is_idempotent_and_every_definition_is_categorized()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var before = await FeatureCountsAsync(db);
        Assert.Equal(17, before.Categories);
        Assert.True(before.Definitions >= 250);
        Assert.True(before.Assignments >= 500);
        Assert.Equal(0, before.Uncategorized);

        await VeloxiaVehicleImporter.ImportAsync(
            db,
            new Velora.BuildingBlocks.Infrastructure.SystemClock(),
            null,
            default);

        var after = await FeatureCountsAsync(db);
        Assert.Equal(before, after);

        var duplicates = await db.Database.SqlQuery<int>($"""
            SELECT count(*)::int AS "Value"
            FROM (
                SELECT trim_year_id, feature_definition_id, kind, count(*) AS row_count
                FROM catalog.trim_year_features
                GROUP BY trim_year_id, feature_definition_id, kind
                HAVING count(*) > 1
            ) AS duplicated
            """).SingleAsync();
        Assert.Equal(0, duplicates);
    }

    private static async Task<(int Categories, int Definitions, int Assignments, int Uncategorized)> FeatureCountsAsync(
        CatalogDbContext db)
    {
        var categories = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.feature_categories").SingleAsync();
        var definitions = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.feature_definitions").SingleAsync();
        var assignments = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.trim_year_features").SingleAsync();
        var uncategorized = await db.Database.SqlQuery<int>($"""
            SELECT count(*)::int AS "Value"
            FROM catalog.feature_definitions AS definition
            WHERE NOT EXISTS (
                SELECT 1
                FROM catalog.feature_definition_categories AS link
                WHERE link.feature_definition_id = definition.id)
            """).SingleAsync();
        return (categories, definitions, assignments, uncategorized);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
