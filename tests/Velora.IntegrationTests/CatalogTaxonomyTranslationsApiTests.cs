using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogTaxonomyTranslationsApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogTaxonomyTranslationsApiTests));

    [DatabaseFact]
    public async Task Models_endpoint_returns_english_localized_names()
    {
        using var client = _factory.CreateSecureClient();

        var models = await client.GetFromJsonAsync<IReadOnlyList<VehicleModelDto>>(
            "/api/v1/catalog/models?brand=bmw&lang=en");

        Assert.NotNull(models);
        var m5 = Assert.Single(models!, model => model.ModelSlug == "m5");
        Assert.Equal("M5", m5.LocalizedName);
        Assert.Equal("m5", m5.LocalizedSlug);
    }

    [DatabaseFact]
    public async Task Models_endpoint_returns_null_localized_names_without_fa_data()
    {
        using var client = _factory.CreateSecureClient();

        var models = await client.GetFromJsonAsync<IReadOnlyList<VehicleModelDto>>(
            "/api/v1/catalog/models?brand=bmw&lang=fa");

        Assert.NotNull(models);
        Assert.NotEmpty(models!);
        Assert.All(models!, model =>
        {
            Assert.Null(model.LocalizedName);
            Assert.Null(model.LocalizedSlug);
            Assert.False(string.IsNullOrWhiteSpace(model.ModelName));
        });
    }

    [DatabaseFact]
    public async Task Trims_endpoint_returns_localized_trim_names()
    {
        using var client = _factory.CreateSecureClient();

        var trims = await client.GetFromJsonAsync<IReadOnlyList<VehicleTrimDto>>(
            "/api/v1/catalog/trims?brand=bmw&model=m5&year=2026&lang=en");

        Assert.NotNull(trims);
        var trim = Assert.Single(trims!);
        Assert.Equal("M5", trim.LocalizedName);
        Assert.Equal("m5", trim.LocalizedSlug);
    }

    [DatabaseFact]
    public async Task Importer_translation_sync_is_idempotent()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var before = await TranslationCountsAsync(db);
        Assert.True(before.Models >= 29);
        Assert.True(before.Generations >= 29);
        Assert.True(before.Trims >= 29);
        Assert.Equal(0, before.FaModels);

        await VeloxiaVehicleImporter.ImportAsync(
            db,
            new Velora.BuildingBlocks.Infrastructure.SystemClock(),
            null,
            default);

        var after = await TranslationCountsAsync(db);
        Assert.Equal(before, after);
    }

    private static async Task<(int Models, int Generations, int Trims, int FaModels)> TranslationCountsAsync(
        CatalogDbContext db)
    {
        var models = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_model_translations WHERE language_code = 'en'").SingleAsync();
        var generations = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_generation_translations WHERE language_code = 'en'").SingleAsync();
        var trims = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_trim_translations WHERE language_code = 'en'").SingleAsync();
        var faModels = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_model_translations WHERE language_code = 'fa'").SingleAsync();
        return (models, generations, trims, faModels);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
