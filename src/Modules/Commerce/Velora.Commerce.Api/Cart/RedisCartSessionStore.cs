using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Logging;
using StackExchange.Redis;
using Velora.BuildingBlocks.Application;

namespace Velora.Commerce.Api.Cart;

/// <summary>Minimal Redis operations the cart store needs; abstracts the multiplexer for tests.</summary>
public interface ICartRedisBackend
{
    Task<IReadOnlyList<string>> GetAsync(string sessionId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> AddAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> RemoveAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default);

    Task ClearAsync(string sessionId, CancellationToken cancellationToken = default);

    Task PingAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// StackExchange.Redis implementation. The cart is a Redis list per session with a sliding
/// 30-day TTL; mutations are Lua scripts so add/remove stay atomic and preserve insertion order.
/// </summary>
public sealed class StackExchangeRedisCartBackend : ICartRedisBackend, IDisposable
{
    // KEYS[1]=cart key; ARGV[1]=vehicle id; ARGV[2]=ttl seconds.
    private const string AddScript = """
        local exists = redis.call('LPOS', KEYS[1], ARGV[1])
        if not exists then
          redis.call('RPUSH', KEYS[1], ARGV[1])
        end
        redis.call('EXPIRE', KEYS[1], ARGV[2])
        return 1
        """;

    private const string RemoveScript = """
        redis.call('LREM', KEYS[1], 0, ARGV[1])
        if redis.call('EXISTS', KEYS[1]) == 1 then
          redis.call('EXPIRE', KEYS[1], ARGV[2])
        end
        return 1
        """;

    private static readonly TimeSpan IdleTimeout = TimeSpan.FromDays(30);
    private readonly CartRedisOptions options;
    private readonly SemaphoreSlim connectGate = new(1, 1);
    private IConnectionMultiplexer? connection;
    private bool disposed;

    public StackExchangeRedisCartBackend(CartRedisOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        options.EnsureValid();
        this.options = options;
    }

    public async Task<IReadOnlyList<string>> GetAsync(
        string sessionId,
        CancellationToken cancellationToken = default)
    {
        var database = await GetDatabaseAsync().ConfigureAwait(false);
        var key = KeyFor(sessionId);
        var values = await database.ListRangeAsync(key).ConfigureAwait(false);
        if (values.Length == 0)
        {
            return [];
        }

        await database.KeyExpireAsync(key, IdleTimeout).ConfigureAwait(false);
        return ToStrings(values);
    }

    public async Task<IReadOnlyList<string>> AddAsync(
        string sessionId,
        string vehicleId,
        CancellationToken cancellationToken = default)
    {
        var database = await GetDatabaseAsync().ConfigureAwait(false);
        var key = KeyFor(sessionId);
        await database.ScriptEvaluateAsync(
            AddScript,
            [key],
            [vehicleId, (long)IdleTimeout.TotalSeconds]).ConfigureAwait(false);
        var values = await database.ListRangeAsync(key).ConfigureAwait(false);
        return ToStrings(values);
    }

    public async Task<IReadOnlyList<string>> RemoveAsync(
        string sessionId,
        string vehicleId,
        CancellationToken cancellationToken = default)
    {
        var database = await GetDatabaseAsync().ConfigureAwait(false);
        var key = KeyFor(sessionId);
        await database.ScriptEvaluateAsync(
            RemoveScript,
            [key],
            [vehicleId, (long)IdleTimeout.TotalSeconds]).ConfigureAwait(false);
        var values = await database.ListRangeAsync(key).ConfigureAwait(false);
        return ToStrings(values);
    }

    public async Task ClearAsync(string sessionId, CancellationToken cancellationToken = default)
    {
        var database = await GetDatabaseAsync().ConfigureAwait(false);
        await database.KeyDeleteAsync(KeyFor(sessionId)).ConfigureAwait(false);
    }

    public async Task PingAsync(CancellationToken cancellationToken = default)
    {
        var database = await GetDatabaseAsync().ConfigureAwait(false);
        await database.PingAsync().ConfigureAwait(false);
    }

    public void Dispose()
    {
        if (disposed)
        {
            return;
        }

        disposed = true;
        connection?.Dispose();
        connectGate.Dispose();
    }

    private async Task<IDatabase> GetDatabaseAsync()
    {
        ObjectDisposedException.ThrowIf(disposed, this);
        var existing = Volatile.Read(ref connection);
        if (existing is not null)
        {
            return existing.GetDatabase();
        }

        await connectGate.WaitAsync().ConfigureAwait(false);
        try
        {
            ObjectDisposedException.ThrowIf(disposed, this);
            if (connection is null)
            {
                var configuration = ConfigurationOptions.Parse(options.ConnectionString);
                configuration.AbortOnConnectFail = false;
                configuration.ConnectRetry = 0;
                configuration.ConnectTimeout = options.ConnectTimeoutMilliseconds;
                configuration.SyncTimeout = options.TimeoutMilliseconds;
                configuration.AsyncTimeout = options.TimeoutMilliseconds;
                configuration.ClientName ??= "velora-api";
                var created = await ConnectionMultiplexer.ConnectAsync(configuration).ConfigureAwait(false);
                Volatile.Write(ref connection, created);
            }

            return connection.GetDatabase();
        }
        finally
        {
            connectGate.Release();
        }
    }

    private string KeyFor(string sessionId) => $"{options.KeyPrefix}{sessionId}";

    private static string[] ToStrings(RedisValue[] values) =>
        values.Select(value => value.ToString()).ToArray();
}

/// <summary>
/// Redis-backed cart store with an explicit degraded fallback to <see cref="InMemoryCartSessionStore"/>
/// when Redis is unreachable. The fallback keeps a single instance usable; state is not shared
/// across instances and is lost on restart, which the readiness check reports as Degraded.
/// </summary>
public sealed partial class RedisCartSessionStore : ICartSessionStore
{
    private readonly ICartRedisBackend backend;
    private readonly InMemoryCartSessionStore fallback;
    private readonly ILogger<RedisCartSessionStore> logger;
    private int fallbackActive;
    private long lastFallbackLogTicks;

    public RedisCartSessionStore(
        ICartRedisBackend backend,
        InMemoryCartSessionStore fallback,
        ILogger<RedisCartSessionStore> logger)
    {
        this.backend = backend;
        this.fallback = fallback;
        this.logger = logger;
        SetFallbackActive(false);
    }

    public bool IsFallbackActive => Volatile.Read(ref fallbackActive) == 1;

    public Task<IReadOnlyList<string>> GetAsync(string sessionId, CancellationToken cancellationToken = default) =>
        ExecuteWithFallbackAsync(
            () => backend.GetAsync(sessionId, cancellationToken),
            () => fallback.GetAsync(sessionId, cancellationToken),
            cancellationToken);

    public Task<IReadOnlyList<string>> AddAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default) =>
        ExecuteWithFallbackAsync(
            () => backend.AddAsync(sessionId, vehicleId, cancellationToken),
            () => fallback.AddAsync(sessionId, vehicleId, cancellationToken),
            cancellationToken);

    public Task<IReadOnlyList<string>> RemoveAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default) =>
        ExecuteWithFallbackAsync(
            () => backend.RemoveAsync(sessionId, vehicleId, cancellationToken),
            () => fallback.RemoveAsync(sessionId, vehicleId, cancellationToken),
            cancellationToken);

    public async Task ClearAsync(string sessionId, CancellationToken cancellationToken = default)
    {
        try
        {
            await backend.ClearAsync(sessionId, cancellationToken).ConfigureAwait(false);
            SetFallbackActive(false);
        }
        catch (Exception exception) when (!IsCancellation(exception, cancellationToken))
        {
            MarkFallback(exception);
            await fallback.ClearAsync(sessionId, cancellationToken).ConfigureAwait(false);
        }
    }

    public async Task<CartStoreHealth> CheckHealthAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            await backend.PingAsync(cancellationToken).ConfigureAwait(false);
            SetFallbackActive(false);
            return new CartStoreHealth(CartStorageProvider.Redis, RedisAvailable: true, FallbackActive: false);
        }
        catch (Exception exception) when (!IsCancellation(exception, cancellationToken))
        {
            MarkFallback(exception);
            return new CartStoreHealth(CartStorageProvider.Redis, RedisAvailable: false, FallbackActive: true);
        }
    }

    private async Task<IReadOnlyList<string>> ExecuteWithFallbackAsync(
        Func<Task<IReadOnlyList<string>>> redisOperation,
        Func<Task<IReadOnlyList<string>>> fallbackOperation,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await redisOperation().ConfigureAwait(false);
            SetFallbackActive(false);
            return result;
        }
        catch (Exception exception) when (!IsCancellation(exception, cancellationToken))
        {
            MarkFallback(exception);
            return await fallbackOperation().ConfigureAwait(false);
        }
    }

    private static bool IsCancellation(Exception exception, CancellationToken cancellationToken) =>
        exception is OperationCanceledException && cancellationToken.IsCancellationRequested;

    private void SetFallbackActive(bool active)
    {
        Volatile.Write(ref fallbackActive, active ? 1 : 0);
        VeloraDiagnostics.SetCartRedisFallbackActive(active);
    }

    private void MarkFallback(Exception exception)
    {
        SetFallbackActive(true);

        // Redis outages can fail every request; log at most once every 30 seconds to keep the
        // warning visible without flooding the log pipeline. No connection string/secret here.
        var now = Environment.TickCount64;
        var last = Volatile.Read(ref lastFallbackLogTicks);
        if (last != 0 && now - last < 30_000)
        {
            return;
        }

        if (Interlocked.CompareExchange(ref lastFallbackLogTicks, now, last) == last)
        {
            LogFallback(logger, exception.GetType().Name);
        }
    }

    [LoggerMessage(EventId = 1, Level = LogLevel.Warning,
        Message = "Redis cart store unavailable ({ExceptionType}); using the in-process fallback (carts are not shared across instances).")]
    private static partial void LogFallback(ILogger logger, string exceptionType);
}

/// <summary>Readiness check for the cart store. Degraded means Redis is down and fallback is active.</summary>
public sealed class CartHealthCheck(ICartSessionStore store) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        var health = await store.CheckHealthAsync(cancellationToken).ConfigureAwait(false);
        var data = new Dictionary<string, object>
        {
            ["provider"] = health.Provider.ToString().ToLowerInvariant(),
            ["redisAvailable"] = health.RedisAvailable,
            ["fallbackActive"] = health.FallbackActive,
        };

        if (health.Provider == CartStorageProvider.Memory)
        {
            return HealthCheckResult.Healthy("In-process cart store (single instance only).", data);
        }

        if (health.RedisAvailable && !health.FallbackActive)
        {
            return HealthCheckResult.Healthy("Redis cart store reachable.", data);
        }

        return HealthCheckResult.Degraded(
            "Redis cart store unavailable; using the in-process fallback. Carts are not shared across instances.",
            data: data);
    }
}
