namespace Velora.BuildingBlocks.Application.FeatureFlags;

/// <summary>
/// Cross-module read-only gate for public, code-allowlisted feature flags (ADR-033). Modules
/// consume this abstraction instead of referencing the Platform module directly; the Platform
/// infrastructure implements it with the same environment/rollout/role evaluation as the public
/// flags endpoint. Unknown, private or missing flags always evaluate as disabled (fail closed).
/// </summary>
public interface IPublicFeatureFlagGate
{
    Task<bool> IsEnabledAsync(
        string key,
        Guid? userId,
        IReadOnlyCollection<string>? roles,
        CancellationToken cancellationToken = default);
}
