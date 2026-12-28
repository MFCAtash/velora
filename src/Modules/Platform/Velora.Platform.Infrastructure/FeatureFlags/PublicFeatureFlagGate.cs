using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Velora.BuildingBlocks.Application.FeatureFlags;
using Velora.Platform.Application.FeatureFlags;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Infrastructure.FeatureFlags;

/// <summary>
/// Server-side enforcement for public feature flags. Uses the same code-owned allowlist,
/// environment resolution and evaluator as the public flags endpoint so a disabled or
/// kill-switched flag can never be bypassed by calling a module endpoint directly.
/// </summary>
public sealed class PublicFeatureFlagGate(
    IFeatureFlagRepository repository,
    IConfiguration configuration,
    IHostEnvironment hostEnvironment) : IPublicFeatureFlagGate
{
    public async Task<bool> IsEnabledAsync(
        string key,
        Guid? userId,
        IReadOnlyCollection<string>? roles,
        CancellationToken cancellationToken = default)
    {
        var normalizedKey = FeatureFlag.NormalizeKey(key);
        if (!FeatureFlagCatalog.IsPubliclyAllowlisted(normalizedKey))
        {
            return false;
        }

        var environment = PlatformEnvironment.Resolve(
            configuration[PlatformEnvironment.ConfigurationKey],
            hostEnvironment.EnvironmentName);
        var flag = await repository.GetAsync(normalizedKey, environment, cancellationToken)
            .ConfigureAwait(false);
        return flag is not null
            && flag.IsPublic
            && FeatureFlagEvaluator.Evaluate(flag, roles, userId);
    }
}
