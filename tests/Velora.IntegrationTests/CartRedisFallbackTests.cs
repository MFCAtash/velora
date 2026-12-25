using System.Diagnostics.Metrics;
using System.Net;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Api.Cart;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Redis cart adapter wiring through the real host: an unreachable cache must fall back to the
/// in-process store and surface the degradation on /health/ready instead of failing requests.
/// </summary>
[DatabaseReset]
public sealed class CartRedisFallbackTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateWithRedisCartFallback(
        typeof(CartRedisFallbackTests),
        "127.0.0.1:1,abortConnect=false,connectTimeout=100");

    [DatabaseFact]
    public async Task Unreachable_redis_falls_back_to_memory_and_readiness_reports_degraded()
    {
        using var scope = _factory.Services.CreateScope();
        var store = scope.ServiceProvider.GetRequiredService<ICartSessionStore>();

        Assert.Equal(["vehicle-1"], await store.AddAsync("session-1", "vehicle-1"));
        Assert.Equal(["vehicle-1"], await store.GetAsync("session-1"));
        var health = await store.CheckHealthAsync();
        Assert.Equal(CartStorageProvider.Redis, health.Provider);
        Assert.False(health.RedisAvailable);
        Assert.True(health.FallbackActive);

        using var client = _factory.CreateClient();
        using var response = await client.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("Degraded", document.RootElement.GetProperty("status").GetString());
        var cart = document.RootElement.GetProperty("checks").EnumerateArray()
            .Single(check => check.GetProperty("name").GetString() == "cart");
        Assert.Equal("Degraded", cart.GetProperty("status").GetString());
        var data = cart.GetProperty("data");
        Assert.Equal("redis", data.GetProperty("provider").GetString());
        Assert.False(data.GetProperty("redisAvailable").GetBoolean());
        Assert.True(data.GetProperty("fallbackActive").GetBoolean());
        Assert.Equal(1, ObserveCartFallbackGauge());
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    private static int ObserveCartFallbackGauge()
    {
        using var listener = new MeterListener();
        var observed = -1;
        listener.InstrumentPublished = (instrument, meterListener) =>
        {
            if (instrument.Meter.Name == VeloraDiagnostics.Name
                && instrument.Name == "velora.cart.redis_fallback_active")
            {
                meterListener.EnableMeasurementEvents(instrument);
            }
        };
        listener.SetMeasurementEventCallback<int>((instrument, measurement, _, _) =>
        {
            if (instrument.Name == "velora.cart.redis_fallback_active")
            {
                observed = measurement;
            }
        });
        listener.Start();
        listener.RecordObservableInstruments();
        return observed;
    }
}
