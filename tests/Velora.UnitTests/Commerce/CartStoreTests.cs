using System.Diagnostics.Metrics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging.Abstractions;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Api.Cart;

namespace Velora.UnitTests.Commerce;

public sealed class CartStoreTests
{
    private static IConfiguration BuildConfig(params (string Key, string? Value)[] values) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value)))
            .Build();

    [Fact]
    public async Task In_memory_store_adds_idempotently_keeps_order_and_isolates_sessions()
    {
        var store = new InMemoryCartSessionStore();

        Assert.Equal(["v1"], await store.AddAsync("s1", "v1"));
        Assert.Equal(["v1", "v2"], await store.AddAsync("s1", "v2"));
        Assert.Equal(["v1", "v2"], await store.AddAsync("s1", "v1"));
        Assert.Equal(["v1"], await store.RemoveAsync("s1", "v2"));

        Assert.Equal(["v1"], await store.GetAsync("s1"));
        Assert.Empty(await store.GetAsync("s2"));

        await store.ClearAsync("s1");
        Assert.Empty(await store.GetAsync("s1"));
    }

    [Fact]
    public void Cart_provider_defaults_to_memory_and_rejects_unknown_values()
    {
        Assert.False(CartStorage.UsesRedis(BuildConfig()));
        Assert.True(CartStorage.UsesRedis(BuildConfig(("Cart:Provider", "Redis"))));
        Assert.False(CartStorage.UsesRedis(BuildConfig(("Cart:Provider", "Memory"))));

        var exception = Assert.Throws<InvalidOperationException>(
            () => CartStorage.ResolveProvider(BuildConfig(("Cart:Provider", "SqlServer"))));
        Assert.Contains("Cart:Provider", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Redis_options_require_connection_string_and_validate_timeouts()
    {
        var missing = new CartRedisOptions().Validate();
        Assert.Contains(missing, p => p.Contains("ConnectionString", StringComparison.Ordinal));

        var options = CartRedisOptions.FromConfiguration(BuildConfig(
            ("Cart:Redis:ConnectionString", "cache:6379,abortConnect=false"),
            ("Cart:Redis:KeyPrefix", "test:cart:"),
            ("Cart:Redis:ConnectTimeoutMilliseconds", "250"),
            ("Cart:Redis:TimeoutMilliseconds", "500")));
        Assert.Empty(options.Validate());
        Assert.Equal("test:cart:", options.KeyPrefix);
        Assert.Equal(250, options.ConnectTimeoutMilliseconds);
        Assert.Equal(500, options.TimeoutMilliseconds);
    }

    [Fact]
    public async Task Redis_store_falls_back_to_memory_when_backend_fails_and_reports_degraded()
    {
        var backend = new FakeRedisBackend { Fail = true };
        var store = new RedisCartSessionStore(
            backend,
            new InMemoryCartSessionStore(),
            NullLogger<RedisCartSessionStore>.Instance);

        Assert.Equal(["v1"], await store.AddAsync("s1", "v1"));
        Assert.Equal(["v1"], await store.GetAsync("s1"));
        Assert.Equal(["v1", "v2"], await store.AddAsync("s1", "v2"));
        Assert.Equal(["v1"], await store.RemoveAsync("s1", "v2"));
        Assert.True(store.IsFallbackActive);
        Assert.Empty(backend.Items);

        var health = await store.CheckHealthAsync();
        Assert.Equal(CartStorageProvider.Redis, health.Provider);
        Assert.False(health.RedisAvailable);
        Assert.True(health.FallbackActive);

        var result = await new CartHealthCheck(store).CheckHealthAsync(new HealthCheckContext());
        Assert.Equal(HealthStatus.Degraded, result.Status);
        Assert.Equal("redis", result.Data["provider"]);
        Assert.Equal(true, result.Data["fallbackActive"]);

        await store.ClearAsync("s1");
        Assert.Empty(await store.GetAsync("s1"));
    }

    [Fact]
    public async Task Redis_store_uses_backend_when_reachable_and_health_is_healthy()
    {
        var backend = new FakeRedisBackend();
        var store = new RedisCartSessionStore(
            backend,
            new InMemoryCartSessionStore(),
            NullLogger<RedisCartSessionStore>.Instance);

        Assert.Equal(["v1"], await store.AddAsync("s1", "v1"));
        Assert.Equal(["v1", "v2"], await store.AddAsync("s1", "v2"));
        Assert.Equal(["v1", "v2"], await store.GetAsync("s1"));
        Assert.False(store.IsFallbackActive);

        var health = await store.CheckHealthAsync();
        Assert.True(health.RedisAvailable);
        Assert.False(health.FallbackActive);

        var result = await new CartHealthCheck(store).CheckHealthAsync(new HealthCheckContext());
        Assert.Equal(HealthStatus.Healthy, result.Status);

        Assert.Equal(["v2"], await store.RemoveAsync("s1", "v1"));
        await store.ClearAsync("s1");
        Assert.Empty(backend.Items);
    }

    [Fact]
    public async Task Cart_health_check_is_healthy_for_memory_provider()
    {
        var result = await new CartHealthCheck(new InMemoryCartSessionStore())
            .CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Healthy, result.Status);
        Assert.Equal("memory", result.Data["provider"]);
        Assert.Equal(false, result.Data["fallbackActive"]);
    }

    [Fact]
    public async Task Redis_store_recovers_after_backend_becomes_reachable()
    {
        var backend = new FakeRedisBackend { Fail = true };
        var store = new RedisCartSessionStore(
            backend,
            new InMemoryCartSessionStore(),
            NullLogger<RedisCartSessionStore>.Instance);

        await store.AddAsync("s1", "fallback-only");
        Assert.True(store.IsFallbackActive);

        backend.Fail = false;
        Assert.Empty(await store.GetAsync("s1"));
        Assert.False(store.IsFallbackActive);
        Assert.Equal(["v1"], await store.AddAsync("s1", "v1"));
        Assert.Equal(["v1"], backend.Items);
    }

    [Fact]
    public async Task Redis_fallback_transitions_are_exported_on_the_cart_fallback_gauge()
    {
        var backend = new FakeRedisBackend { Fail = true };
        var store = new RedisCartSessionStore(
            backend,
            new InMemoryCartSessionStore(),
            NullLogger<RedisCartSessionStore>.Instance);

        Assert.Equal(0, ObserveCartFallbackGauge());
        Assert.Equal(["v1"], await store.AddAsync("s1", "v1"));
        Assert.Equal(1, ObserveCartFallbackGauge());

        backend.Fail = false;
        Assert.Empty(await store.GetAsync("s1"));
        Assert.Equal(0, ObserveCartFallbackGauge());
    }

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

    private sealed class FakeRedisBackend : ICartRedisBackend
    {
        public bool Fail { get; set; }

        public List<string> Items { get; } = [];

        public Task<IReadOnlyList<string>> GetAsync(string sessionId, CancellationToken cancellationToken = default)
        {
            ThrowIfFailing();
            return Task.FromResult<IReadOnlyList<string>>(Items.ToArray());
        }

        public Task<IReadOnlyList<string>> AddAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default)
        {
            ThrowIfFailing();
            if (!Items.Contains(vehicleId, StringComparer.Ordinal))
            {
                Items.Add(vehicleId);
            }

            return Task.FromResult<IReadOnlyList<string>>(Items.ToArray());
        }

        public Task<IReadOnlyList<string>> RemoveAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default)
        {
            ThrowIfFailing();
            Items.RemoveAll(item => string.Equals(item, vehicleId, StringComparison.Ordinal));
            return Task.FromResult<IReadOnlyList<string>>(Items.ToArray());
        }

        public Task ClearAsync(string sessionId, CancellationToken cancellationToken = default)
        {
            ThrowIfFailing();
            Items.Clear();
            return Task.CompletedTask;
        }

        public Task PingAsync(CancellationToken cancellationToken = default)
        {
            ThrowIfFailing();
            return Task.CompletedTask;
        }

        private void ThrowIfFailing()
        {
            if (Fail)
            {
                throw new InvalidOperationException("Redis unavailable (fake).");
            }
        }
    }
}
