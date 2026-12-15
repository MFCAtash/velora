using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleSpecificationsApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleSpecificationsApiTests));

    [DatabaseFact]
    public async Task Specifications_endpoint_returns_typed_values_with_provenance()
    {
        using var client = _factory.CreateSecureClient();

        var specs = await client.GetFromJsonAsync<IReadOnlyList<VehicleSpecificationDto>>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/specifications");

        Assert.NotNull(specs);
        Assert.True(specs!.Count >= 14);
        Assert.All(specs, spec => Assert.Equal(VehicleSpecification.MarketGlobal, spec.MarketCode));
        Assert.All(specs, spec => Assert.Equal("Unverified", spec.VerificationStatus));
        Assert.All(specs, spec => Assert.False(string.IsNullOrWhiteSpace(spec.SourceName)));

        var power = Assert.Single(specs, spec => spec.DefinitionCode == "performance.power_hp");
        Assert.Equal("performance", power.Group);
        Assert.Equal("Numeric", power.ValueType);
        Assert.Equal(717m, power.NumericValue);
        Assert.Null(power.TextValue);
        Assert.Equal("hp", power.UnitCode);
        Assert.Contains("VELOXIA", power.SourceName!, StringComparison.Ordinal);

        var description = Assert.Single(specs, spec => spec.DefinitionCode == "engine.description");
        Assert.Equal("Text", description.ValueType);
        Assert.Contains("V8", description.TextValue!);

        // Null leaves have definitions but no value rows (B-02 honesty rule).
        Assert.DoesNotContain(specs, spec => spec.DefinitionCode == "performance.power_kw");

        var engineIndex = IndexOf(specs, "engine.description");
        var performanceIndex = IndexOf(specs, "performance.power_hp");
        var dimensionsIndex = IndexOf(specs, "dimensions.length_mm");
        Assert.True(engineIndex < performanceIndex && performanceIndex < dimensionsIndex);
    }

    [DatabaseFact]
    public async Task Specifications_endpoint_404s_for_unknown_vehicle()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/specifications");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task Vehicle_detail_still_works_after_typed_specifications()
    {
        using var client = _factory.CreateSecureClient();

        var detail = await client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");

        Assert.NotNull(detail);
        Assert.Equal("bmw-m5-g90-2026", detail!.Card.Id);
        Assert.True(detail.Specs.TryGetProperty("performance", out _));
    }

    [DatabaseFact]
    public async Task Importer_specification_sync_is_idempotent_without_duplicates()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var before = await SpecificationCountsAsync(db);
        Assert.True(before.Definitions >= 21);
        Assert.True(before.Specifications >= 300);

        await VeloxiaVehicleImporter.ImportAsync(
            db,
            new Velora.BuildingBlocks.Infrastructure.SystemClock(),
            null,
            default);

        var after = await SpecificationCountsAsync(db);
        Assert.Equal(before, after);

        var duplicates = await db.Database.SqlQuery<int>($"""
            SELECT count(*)::int AS "Value"
            FROM (
                SELECT trim_year_id, definition_id, market_code, count(*) AS row_count
                FROM catalog.vehicle_specifications
                GROUP BY trim_year_id, definition_id, market_code
                HAVING count(*) > 1
            ) AS duplicated
            """).SingleAsync();
        Assert.Equal(0, duplicates);
    }

    private static async Task<(int Definitions, int Specifications)> SpecificationCountsAsync(CatalogDbContext db)
    {
        var definitions = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.specification_definitions").SingleAsync();
        var specifications = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_specifications").SingleAsync();
        return (definitions, specifications);
    }

    private static int IndexOf(IReadOnlyList<VehicleSpecificationDto> specs, string code)
    {
        for (var i = 0; i < specs.Count; i++)
        {
            if (specs[i].DefinitionCode == code)
            {
                return i;
            }
        }

        return -1;
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
