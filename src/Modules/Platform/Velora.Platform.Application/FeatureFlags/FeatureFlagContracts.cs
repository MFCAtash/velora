using Velora.BuildingBlocks.Application;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Application.FeatureFlags;

/// <summary>Admin view of a feature flag including the version token backing the strong ETag.</summary>
public sealed record FeatureFlagDto(
    string Key,
    string Environment,
    bool Enabled,
    int RolloutPercentage,
    IReadOnlyList<string> AllowedRoles,
    bool KillSwitch,
    string? Description,
    bool IsPublic,
    int Version,
    string UpdatedBy,
    DateTimeOffset UpdatedAt,
    DateTimeOffset CreatedAt);

/// <summary>Public allowlist payload: only public keys with their evaluated state.</summary>
public sealed record PublicFeatureFlagsDto(IReadOnlyDictionary<string, bool> Flags);

public interface IFeatureFlagRepository
{
    Task<FeatureFlag?> GetAsync(string key, string environment, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<FeatureFlag>> ListAsync(string environment, CancellationToken cancellationToken = default);

    Task AddAsync(FeatureFlag flag, CancellationToken cancellationToken = default);
}

public interface IPlatformUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

/// <summary>Resolves the deployment environment a flag row belongs to (config override, then host env).</summary>
public static class PlatformEnvironment
{
    public const string ConfigurationKey = "Platform:Environment";

    public static string Resolve(string? configured, string? hostEnvironmentName)
    {
        var value = !string.IsNullOrWhiteSpace(configured) ? configured : hostEnvironmentName;
        if (string.IsNullOrWhiteSpace(value))
        {
            return "production";
        }

        return value.Trim().ToLowerInvariant();
    }
}

public static class FeatureFlagMapper
{
    public static FeatureFlagDto ToDto(FeatureFlag flag) => new(
        flag.Key,
        flag.Environment,
        flag.Enabled,
        flag.RolloutPercentage,
        flag.AllowedRoles.ToArray(),
        flag.KillSwitch,
        flag.Description,
        flag.IsPublic,
        flag.Version,
        flag.UpdatedBy,
        flag.UpdatedAt,
        flag.CreatedAt);
}
