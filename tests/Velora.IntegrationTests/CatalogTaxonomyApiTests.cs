using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogTaxonomyApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(CatalogTaxonomyApiTests));

    [DatabaseFact]
    public async Task Models_endpoint_reads_normalized_taxonomy()
    {
        using var client = _factory.CreateSecureClient();

        var models = await client.GetFromJsonAsync<IReadOnlyList<VehicleModelDto>>("/api/v1/catalog/models");

        Assert.NotNull(models);
        Assert.True(models!.Count >= 29);
        Assert.All(models, model => Assert.NotEqual(Guid.Empty, model.Id));
        Assert.Contains(models, model => model.BrandSlug == "bmw" && model.ModelSlug == "m5" && model.VehicleCount == 1);
    }

    [DatabaseFact]
    public async Task Brand_models_endpoint_filters_and_404s()
    {
        using var client = _factory.CreateSecureClient();

        var models = await client.GetFromJsonAsync<IReadOnlyList<VehicleModelDto>>("/api/v1/catalog/brands/bmw/models");

        Assert.NotNull(models);
        Assert.All(models!, model => Assert.Equal("bmw", model.BrandSlug));
        Assert.Contains(models!, model => model.ModelSlug == "m5");

        var missing = await client.GetAsync("/api/v1/catalog/brands/no-such-brand/models");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("application/problem+json", missing.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task Trims_endpoint_filters_by_brand_model_and_year()
    {
        using var client = _factory.CreateSecureClient();

        var trims = await client.GetFromJsonAsync<IReadOnlyList<VehicleTrimDto>>(
            "/api/v1/catalog/trims?brand=bmw&model=m5&year=2026");

        Assert.NotNull(trims);
        var trim = Assert.Single(trims!);
        Assert.Equal("bmw", trim.BrandSlug);
        Assert.Equal("m5", trim.ModelSlug);
        Assert.Equal("m5", trim.TrimSlug);
        Assert.Equal(2026, trim.ModelYear);
        Assert.NotEqual(Guid.Empty, trim.Id);
    }

    [DatabaseFact]
    public async Task Taxonomy_is_linked_and_importer_stays_idempotent()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var before = await TaxonomyCountsAsync(db);
        AssertTaxonomyLinked(before);

        await VeloxiaVehicleImporter.ImportAsync(
            db,
            new Velora.BuildingBlocks.Infrastructure.SystemClock(),
            null,
            default);

        var after = await TaxonomyCountsAsync(db);
        Assert.Equal(before, after);
        AssertTaxonomyLinked(after);
    }

    private static async Task<(int Models, int Generations, int Trims, int TrimYears, int Unlinked)> TaxonomyCountsAsync(
        CatalogDbContext db)
    {
        var models = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_models").SingleAsync();
        var generations = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_generations").SingleAsync();
        var trims = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_trims").SingleAsync();
        var trimYears = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_trim_years").SingleAsync();
        var unlinked = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicles WHERE trim_year_id IS NULL").SingleAsync();

        return (models, generations, trims, trimYears, unlinked);
    }

    private static void AssertTaxonomyLinked(
        (int Models, int Generations, int Trims, int TrimYears, int Unlinked) counts)
    {
        Assert.True(counts.Models >= 29);
        Assert.True(counts.Generations >= counts.Models);
        Assert.True(counts.Trims >= counts.Models);
        Assert.True(counts.TrimYears >= counts.Trims);
        Assert.Equal(0, counts.Unlinked);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
