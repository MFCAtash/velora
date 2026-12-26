using Velora.BuildingBlocks.Domain;
using Velora.Platform.Application.FeatureFlags;
using Velora.Platform.Domain.FeatureFlags;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Platform;

public sealed class FeatureFlagTests
{
    private static readonly FakeClock Clock = new(new DateTimeOffset(2026, 12, 26, 8, 0, 0, TimeSpan.Zero));

    [Fact]
    public void Create_defaults_are_safe_and_off()
    {
        var created = FeatureFlag.Create(
            "decision.compare",
            "Production",
            enabled: false,
            rolloutPercentage: 0,
            allowedRoles: null,
            killSwitch: false,
            "desc",
            isPublic: true,
            "admin@example.com",
            Clock);

        Assert.True(created.IsSuccess);
        var flag = created.Value;
        Assert.Equal("decision.compare", flag.Key);
        Assert.Equal("production", flag.Environment);
        Assert.False(flag.Enabled);
        Assert.Equal(0, flag.RolloutPercentage);
        Assert.Empty(flag.AllowedRoles);
        Assert.True(flag.IsPublic);
        Assert.Equal(1, flag.Version);
        Assert.Equal("admin@example.com", flag.UpdatedBy);
        Assert.Equal(Clock.UtcNow, flag.UpdatedAt);
    }

    [Fact]
    public void Private_keys_cannot_be_marked_public()
    {
        var created = FeatureFlag.Create(
            "ai.assistant",
            "production",
            enabled: true,
            rolloutPercentage: 100,
            allowedRoles: null,
            killSwitch: false,
            null,
            isPublic: true,
            "admin",
            Clock);

        Assert.True(created.IsSuccess);
        Assert.False(created.Value.IsPublic);
        Assert.False(FeatureFlagCatalog.IsPubliclyAllowlisted("ai.assistant"));
        Assert.True(FeatureFlagCatalog.IsPubliclyAllowlisted("decision.compare"));
    }

    [Theory]
    [InlineData("", "production", 0)]
    [InlineData("A", "production", 0)]
    [InlineData("Bad Key", "production", 0)]
    [InlineData("valid.key", "", 0)]
    [InlineData("valid.key", "production", -1)]
    [InlineData("valid.key", "production", 101)]
    public void Create_rejects_invalid_key_environment_or_rollout(string key, string environment, int rollout)
    {
        var created = FeatureFlag.Create(
            key, environment, true, rollout, null, false, null, false, "admin", Clock);

        Assert.True(created.IsFailure);
    }

    [Fact]
    public void Create_rejects_unknown_roles_and_canonicalizes_known_roles()
    {
        var unknown = FeatureFlag.Create(
            "decision.compare", "production", true, 100, ["Wizard"], false, null, false, "admin", Clock);
        Assert.True(unknown.IsFailure);
        Assert.Equal("feature_flag.allowed_roles.unknown", unknown.Error.Code);

        var known = FeatureFlag.Create(
            "decision.compare", "production", true, 100, ["admin", "contentmanager", "Admin"], false, null, false, "admin", Clock);
        Assert.True(known.IsSuccess);
        Assert.Equal(["Admin", "ContentManager"], known.Value.AllowedRoles.ToArray());
    }

    [Fact]
    public void Update_requires_matching_expected_version_and_increments_it()
    {
        var flag = FeatureFlag.Create(
            "decision.compare", "production", false, 0, null, false, "d", true, "admin", Clock).Value;
        var before = flag.UpdatedAt;
        Clock.Advance(TimeSpan.FromMinutes(5));

        var stale = flag.Update(true, 100, null, false, "d2", "editor", expectedVersion: 99, Clock);
        Assert.True(stale.IsFailure);
        Assert.Equal(ErrorType.Conflict, stale.Error.Type);
        Assert.Equal(1, flag.Version);

        var updated = flag.Update(true, 100, ["ContentManager"], false, "d2", "editor", expectedVersion: 1, Clock);
        Assert.True(updated.IsSuccess);
        Assert.Equal(2, flag.Version);
        Assert.True(flag.Enabled);
        Assert.Equal(100, flag.RolloutPercentage);
        Assert.Equal("editor", flag.UpdatedBy);
        Assert.True(flag.UpdatedAt > before);

        var missing = flag.Update(true, 100, null, false, null, "editor", expectedVersion: null, Clock);
        Assert.True(missing.IsFailure);
        Assert.Equal(ErrorType.Conflict, missing.Error.Type);
    }

    [Fact]
    public void Kill_switch_always_wins_over_enabled_and_rollout()
    {
        var flag = FeatureFlag.Create(
            "decision.compare", "production", true, 100, null, killSwitch: true, null, true, "admin", Clock).Value;

        Assert.False(FeatureFlagEvaluator.Evaluate(flag, ["Admin"], Guid.NewGuid()));
    }

    [Fact]
    public void Evaluation_honours_rollout_zero_and_hundred()
    {
        var zero = FeatureFlag.Create(
            "decision.compare", "production", true, 0, null, false, null, true, "admin", Clock).Value;
        var full = FeatureFlag.Create(
            "decision.compare", "production", true, 100, null, false, null, true, "admin", Clock).Value;
        var userId = Guid.NewGuid();

        Assert.False(FeatureFlagEvaluator.Evaluate(zero, null, userId));
        Assert.True(FeatureFlagEvaluator.Evaluate(full, null, userId));
        Assert.True(FeatureFlagEvaluator.Evaluate(full, null, null));
    }

    [Fact]
    public void Role_restriction_requires_an_intersecting_role()
    {
        var flag = FeatureFlag.Create(
            "decision.tco", "production", true, 100, ["ContentManager"], false, null, true, "admin", Clock).Value;

        Assert.False(FeatureFlagEvaluator.Evaluate(flag, null, Guid.NewGuid()));
        Assert.False(FeatureFlagEvaluator.Evaluate(flag, ["Customer"], Guid.NewGuid()));
        Assert.True(FeatureFlagEvaluator.Evaluate(flag, ["Customer", "contentmanager"], Guid.NewGuid()));
    }

    [Fact]
    public void Bucketing_is_deterministic_and_spreads_across_percentiles()
    {
        var a = FeatureFlagEvaluator.Bucket("decision.compare", "production", "user-1");
        var b = FeatureFlagEvaluator.Bucket("decision.compare", "production", "user-1");
        Assert.Equal(a, b);
        Assert.InRange(a, 0, 99);

        var buckets = Enumerable.Range(0, 200)
            .Select(index => FeatureFlagEvaluator.Bucket("decision.compare", "production", $"user-{index}"))
            .ToArray();
        Assert.True(buckets.Distinct().Count() > 50, "buckets should be well distributed");
        Assert.Contains(buckets, bucket => bucket < 50);
        Assert.Contains(buckets, bucket => bucket >= 50);
    }

    [Fact]
    public void Public_catalog_contains_only_public_flags_and_private_gated_flags_are_hidden()
    {
        Assert.All(
            FeatureFlagCatalog.All.Where(definition => !definition.IsPublic),
            definition => Assert.False(FeatureFlagCatalog.IsPubliclyAllowlisted(definition.Key)));
        Assert.Contains(FeatureFlagCatalog.All, definition => definition.Key == "content.offline-pack" && definition.IsPublic);
        Assert.Contains(FeatureFlagCatalog.All, definition => definition.Key == "ai.assistant" && !definition.IsPublic);
    }
}
