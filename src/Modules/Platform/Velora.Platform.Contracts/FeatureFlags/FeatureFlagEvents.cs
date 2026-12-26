namespace Velora.Platform.Contracts.FeatureFlags;

/// <summary>
/// Integration event published when a feature flag changes (F5B). Consumers may invalidate short
/// caches; it carries no user data and no private rollout details.
/// </summary>
public sealed record FeatureFlagUpdatedIntegrationEvent(
    string Key,
    string Environment,
    bool Enabled,
    int Version);

public static class FeatureFlagMessageTypes
{
    public const string Updated = "platform.feature-flag.updated";
}
