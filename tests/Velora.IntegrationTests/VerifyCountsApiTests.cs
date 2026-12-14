using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>P0.1.4 counts on real PostgreSQL. `[DatabaseFact]` skipped without Docker/PG.</summary>
[DatabaseReset]
public sealed class VerifyCountsApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(VerifyCountsApiTests));
    [DatabaseFact]
    public async Task Catalog_and_Commerce_and_Identity_counts_match_seed()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var vehicles = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM catalog.vehicles").SingleAsync();
        var vehicleMedia = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM catalog.vehicle_media").SingleAsync();

        Assert.Equal(29, vehicles);
        Assert.Equal(105, vehicleMedia);

        // Commerce tables (different schema; raw SQL).
        var listings = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM commerce.listings").SingleAsync();
        var listingImages = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM commerce.listing_images").SingleAsync();
        var listingPrices = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM commerce.listing_prices").SingleAsync();

        Assert.Equal(29, listings);
        Assert.Equal(105, listingImages);
        // One unverified reference price per listing; no invented verified price.
        Assert.Equal(29, listingPrices);

        // Identity schema exists.
        var identityTables = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM information_schema.tables WHERE table_schema='identity'").SingleAsync();
        Assert.True(identityTables >= 4); // users, sessions, one_time_tokens, user_mfa_factors, user_consents

        // The audit log moved to the shared infra schema (ADR-019); the legacy identity table is gone.
        var sharedAudit = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM information_schema.tables WHERE table_schema='infra' AND table_name='audit_events'").SingleAsync();
        Assert.Equal(1, sharedAudit);
    }

    [DatabaseFact]
    public async Task No_price_or_vin_in_catalog()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();

        var hasPrice = await db.Database.SqlQuery<int>(
            $"SELECT count(*)::int AS \"Value\" FROM information_schema.columns WHERE table_schema='catalog' AND table_name='vehicles' AND column_name IN ('price','base_price','market_price','final_price','vin')").SingleAsync();

        Assert.Equal(0, hasPrice); // ADR-006
    }

    [DatabaseFact]
    public async Task Importer_is_idempotent_on_real_pg()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var before = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM catalog.vehicles").SingleAsync();

        await Velora.Catalog.Infrastructure.VeloxiaVehicleImporter.ImportAsync(db, new Velora.BuildingBlocks.Infrastructure.SystemClock(), null, default);
        var afterFirst = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM catalog.vehicles").SingleAsync();
        await Velora.Catalog.Infrastructure.VeloxiaVehicleImporter.ImportAsync(db, new Velora.BuildingBlocks.Infrastructure.SystemClock(), null, default);
        var afterSecond = await db.Database.SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM catalog.vehicles").SingleAsync();

        Assert.Equal(before, afterFirst);
        Assert.Equal(afterFirst, afterSecond); // no duplication
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
