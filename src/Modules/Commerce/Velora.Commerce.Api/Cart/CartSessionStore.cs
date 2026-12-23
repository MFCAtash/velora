using System.Collections.Concurrent;
using Microsoft.Extensions.Configuration;

namespace Velora.Commerce.Api.Cart;

/// <summary>Cart persistence provider selected by <c>Cart:Provider</c>.</summary>
public enum CartStorageProvider
{
    Memory,
    Redis,
}

/// <summary>Reads and validates the cart store selection. Memory is Development/test only.</summary>
public static class CartStorage
{
    public const string ConfigurationKey = "Cart:Provider";

    public static CartStorageProvider ResolveProvider(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var configured = configuration[ConfigurationKey]?.Trim();
        if (string.IsNullOrEmpty(configured)
            || configured.Equals("Memory", StringComparison.OrdinalIgnoreCase))
        {
            return CartStorageProvider.Memory;
        }

        if (configured.Equals("Redis", StringComparison.OrdinalIgnoreCase))
        {
            return CartStorageProvider.Redis;
        }

        throw new InvalidOperationException(
            $"Unsupported {ConfigurationKey} '{configured}'. Supported values are 'Memory' and 'Redis'.");
    }

    public static bool UsesRedis(IConfiguration configuration) =>
        ResolveProvider(configuration) == CartStorageProvider.Redis;
}

/// <summary>Non-secret Redis connection settings for the session cart store.</summary>
public sealed class CartRedisOptions
{
    public const string SectionName = "Cart:Redis";
    public const string DefaultKeyPrefix = "velora:cart:";

    public string ConnectionString { get; set; } = string.Empty;

    public string KeyPrefix { get; set; } = DefaultKeyPrefix;

    public int ConnectTimeoutMilliseconds { get; set; } = 1000;

    public int TimeoutMilliseconds { get; set; } = 1000;

    public static CartRedisOptions FromConfiguration(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var prefix = configuration[$"{SectionName}:KeyPrefix"]?.Trim();
        return new CartRedisOptions
        {
            ConnectionString = configuration[$"{SectionName}:ConnectionString"]?.Trim() ?? string.Empty,
            KeyPrefix = string.IsNullOrEmpty(prefix) ? DefaultKeyPrefix : prefix,
            ConnectTimeoutMilliseconds = ReadPositive(
                configuration[$"{SectionName}:ConnectTimeoutMilliseconds"], 1000),
            TimeoutMilliseconds = ReadPositive(
                configuration[$"{SectionName}:TimeoutMilliseconds"], 1000),
        };
    }

    public IReadOnlyList<string> Validate()
    {
        var problems = new List<string>();

        if (string.IsNullOrWhiteSpace(ConnectionString))
        {
            problems.Add($"{SectionName}:ConnectionString is required when Cart:Provider is Redis.");
        }

        if (string.IsNullOrWhiteSpace(KeyPrefix) || KeyPrefix.Length > 64 || KeyPrefix.Any(char.IsWhiteSpace))
        {
            problems.Add($"{SectionName}:KeyPrefix must be a non-empty token of at most 64 characters without whitespace.");
        }

        if (ConnectTimeoutMilliseconds is < 100 or > 30000)
        {
            problems.Add($"{SectionName}:ConnectTimeoutMilliseconds must be between 100 and 30000.");
        }

        if (TimeoutMilliseconds is < 100 or > 30000)
        {
            problems.Add($"{SectionName}:TimeoutMilliseconds must be between 100 and 30000.");
        }

        return problems;
    }

    public void EnsureValid()
    {
        var problems = Validate();
        if (problems.Count == 0)
        {
            return;
        }

        throw new InvalidOperationException(
            "Invalid cart store configuration:" + Environment.NewLine + "- " + string.Join(Environment.NewLine + "- ", problems));
    }

    private static int ReadPositive(string? value, int fallback) =>
        int.TryParse(value, out var parsed) && parsed > 0 ? parsed : fallback;
}

/// <summary>Health snapshot for the cart store, reported by <see cref="CartHealthCheck"/>.</summary>
public sealed record CartStoreHealth(CartStorageProvider Provider, bool RedisAvailable, bool FallbackActive);

/// <summary>Session cart persistence contract. Vehicles are unique stock, so lines are quantity 1.</summary>
public interface ICartSessionStore
{
    Task<IReadOnlyList<string>> GetAsync(string sessionId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> AddAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> RemoveAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default);

    Task ClearAsync(string sessionId, CancellationToken cancellationToken = default);

    Task<CartStoreHealth> CheckHealthAsync(CancellationToken cancellationToken = default);
}

/// <summary>
/// In-process session cart store. Fast and dependency-free, but per-instance: use it only for
/// local Development/tests or as the documented degraded fallback when Redis is unreachable.
/// </summary>
public sealed class InMemoryCartSessionStore : ICartSessionStore
{
    private static readonly TimeSpan IdleTimeout = TimeSpan.FromDays(30);
    private readonly ConcurrentDictionary<string, Entry> sessions = new(StringComparer.Ordinal);

    public Task<IReadOnlyList<string>> GetAsync(string sessionId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!sessions.TryGetValue(sessionId, out var entry)) return Task.FromResult<IReadOnlyList<string>>([]);
        lock (entry.Gate)
        {
            entry.TouchedAt = DateTimeOffset.UtcNow;
            return Task.FromResult<IReadOnlyList<string>>(entry.Items.ToArray());
        }
    }

    public Task<IReadOnlyList<string>> AddAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Prune();
        var entry = sessions.GetOrAdd(sessionId, _ => new Entry());
        lock (entry.Gate)
        {
            if (!entry.Items.Contains(vehicleId, StringComparer.Ordinal))
            {
                entry.Items.Add(vehicleId);
            }

            entry.TouchedAt = DateTimeOffset.UtcNow;
            return Task.FromResult<IReadOnlyList<string>>(entry.Items.ToArray());
        }
    }

    public Task<IReadOnlyList<string>> RemoveAsync(string sessionId, string vehicleId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!sessions.TryGetValue(sessionId, out var entry)) return Task.FromResult<IReadOnlyList<string>>([]);
        lock (entry.Gate)
        {
            entry.Items.RemoveAll(item => string.Equals(item, vehicleId, StringComparison.Ordinal));
            entry.TouchedAt = DateTimeOffset.UtcNow;
            return Task.FromResult<IReadOnlyList<string>>(entry.Items.ToArray());
        }
    }

    public Task ClearAsync(string sessionId, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (sessions.TryGetValue(sessionId, out var entry))
        {
            lock (entry.Gate)
            {
                entry.Items.Clear();
                entry.TouchedAt = DateTimeOffset.UtcNow;
            }
        }

        return Task.CompletedTask;
    }

    public Task<CartStoreHealth> CheckHealthAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult(new CartStoreHealth(CartStorageProvider.Memory, RedisAvailable: false, FallbackActive: false));

    private void Prune()
    {
        var threshold = DateTimeOffset.UtcNow - IdleTimeout;
        foreach (var (id, entry) in sessions)
        {
            if (entry.TouchedAt < threshold)
            {
                sessions.TryRemove(id, out _);
            }
        }
    }

    private sealed class Entry
    {
        public object Gate { get; } = new();

        public List<string> Items { get; } = [];

        public DateTimeOffset TouchedAt { get; set; } = DateTimeOffset.UtcNow;
    }
}
