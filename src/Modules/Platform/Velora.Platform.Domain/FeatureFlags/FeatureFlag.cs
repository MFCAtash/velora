using Velora.BuildingBlocks.Domain;

namespace Velora.Platform.Domain.FeatureFlags;

/// <summary>
/// One flag definition in the code-level catalog. Defaults are off (F5B / §7.5) unless explicitly
/// opted in here by an approved product decision; private 6C flags always stay default-off.
/// </summary>
public sealed record FeatureFlagDefinition(string Key, bool IsPublic, string Description, bool DefaultEnabled = false);

/// <summary>
/// Code allowlist of known feature flags. The public endpoint only ever exposes public definitions;
/// gated 6C capabilities are listed as private so even a mistaken database row cannot leak them.
/// </summary>
public static class FeatureFlagCatalog
{
    public static readonly IReadOnlyList<FeatureFlagDefinition> All =
    [
        new("decision.compare", true, "Comparison decision support and difference-only view."),
        new("decision.tco", true, "Five-year total-cost-of-ownership explorer with sourced assumptions."),
        new("decision.evidence", true, "Verifiable vehicle evidence passport and inspection tour."),
        new("decision.market-pulse", true, "Public aggregate market pulse with k>=10 suppression and honest source/as-of metadata."),
        new("content.reading", true, "Enhanced reading experience (progress, time lens, annotations)."),
        new("content.offline-pack", true, "Explicit opt-in offline public content pack.", DefaultEnabled: true),
        new("content.articles", true, "Public editorial articles and guides.", DefaultEnabled: true),
        new("realtime.sse", false, "Gated 6C: authenticated per-user SSE notifications."),
        new("auth.passkey", false, "Gated 6C: WebAuthn passkey sign-in."),
        new("search.hybrid", false, "Gated 6C: hybrid semantic search with evaluation gate."),
        new("ai.assistant", false, "Gated 6C: AI assistant with source grounding and cost caps."),
        new("experience.3d", false, "Gated 6C: 3D/AR vehicle viewer and configurator."),
        new("analytics.privacy", false, "Gated 6C: privacy-preserving aggregate analytics."),
    ];

    private static readonly HashSet<string> PublicKeys = All
        .Where(definition => definition.IsPublic)
        .Select(definition => definition.Key)
        .ToHashSet(StringComparer.Ordinal);

    public static IReadOnlyCollection<string> PublicFlagKeys => PublicKeys;

    public static bool IsPubliclyAllowlisted(string? key) =>
        !string.IsNullOrWhiteSpace(key) && PublicKeys.Contains(key);

    public static bool IsKnown(string? key) =>
        !string.IsNullOrWhiteSpace(key) && All.Any(definition => definition.Key == key);
}

/// <summary>
/// Feature flag aggregate (F5B, §7.5). Safe defaults: off, no rollout, no roles. Updates are
/// versioned for optimistic concurrency (ETag / If-Match) and audited through <see cref="IAuditable"/>.
/// </summary>
public sealed class FeatureFlag : AggregateRoot<Guid>, IAuditable
{
    public const int MaxKeyLength = 100;
    public const int MaxEnvironmentLength = 32;
    public const int MaxDescriptionLength = 500;
    public const int MaxUpdatedByLength = 160;
    public const int MaxRoleLength = 64;
    public const int MaxRoles = 20;

    private static readonly string[] KnownRoles =
    [
        "Customer",
        "SalesAgent",
        "SalesManager",
        "InventoryManager",
        "ContentEditor",
        "ContentManager",
        "DataReviewer",
        "Finance",
        "Support",
        "Admin",
    ];

    private FeatureFlag()
    {
    }

    private FeatureFlag(
        Guid id,
        string key,
        string environment,
        bool enabled,
        int rolloutPercentage,
        List<string> allowedRoles,
        bool killSwitch,
        string? description,
        bool isPublic,
        string updatedBy,
        DateTimeOffset now) : base(id)
    {
        Key = key;
        Environment = environment;
        Enabled = enabled;
        RolloutPercentage = rolloutPercentage;
        AllowedRoles = allowedRoles;
        KillSwitch = killSwitch;
        Description = description;
        IsPublic = isPublic;
        Version = 1;
        UpdatedBy = updatedBy;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string Key { get; private set; } = string.Empty;

    public string Environment { get; private set; } = string.Empty;

    public bool Enabled { get; private set; }

    public int RolloutPercentage { get; private set; }

    public List<string> AllowedRoles { get; private set; } = [];

    public bool KillSwitch { get; private set; }

    public string? Description { get; private set; }

    /// <summary>
    /// True only for catalog-allowlisted public flags. Even if this column were forced to true for
    /// a private key, the public query still filters through <see cref="FeatureFlagCatalog"/>.
    /// </summary>
    public bool IsPublic { get; private set; }

    public int Version { get; private set; }

    public string UpdatedBy { get; private set; } = string.Empty;

    public DateTimeOffset UpdatedAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public static string NormalizeKey(string? key) => (key ?? string.Empty).Trim().ToLowerInvariant();

    public static string NormalizeEnvironment(string? environment) => (environment ?? string.Empty).Trim().ToLowerInvariant();

    public static Result<FeatureFlag> Create(
        string? key,
        string? environment,
        bool enabled,
        int rolloutPercentage,
        IReadOnlyCollection<string>? allowedRoles,
        bool killSwitch,
        string? description,
        bool isPublic,
        string? updatedBy,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);

        var normalizedKey = NormalizeKey(key);
        if (!IsValidKey(normalizedKey))
        {
            return Result.Failure<FeatureFlag>(Error.Validation(
                "feature_flag.key.invalid",
                "Feature flag key must be 2-100 lowercase letters, digits, dots, underscores or hyphens and start with a letter or digit."));
        }

        var normalizedEnvironment = NormalizeEnvironment(environment);
        if (!IsValidEnvironment(normalizedEnvironment))
        {
            return Result.Failure<FeatureFlag>(Error.Validation(
                "feature_flag.environment.invalid",
                "Environment must be 1-32 lowercase letters, digits or hyphens."));
        }

        if (rolloutPercentage is < 0 or > 100)
        {
            return Result.Failure<FeatureFlag>(Error.Validation(
                "feature_flag.rollout.invalid",
                "Rollout percentage must be between 0 and 100."));
        }

        var roles = NormalizeRoles(allowedRoles);
        if (roles.IsFailure)
        {
            return Result.Failure<FeatureFlag>(roles.Error);
        }

        var normalizedDescription = NormalizeDescription(description);
        if (normalizedDescription.IsFailure)
        {
            return Result.Failure<FeatureFlag>(normalizedDescription.Error);
        }

        var actor = NormalizeActor(updatedBy);
        if (actor.IsFailure)
        {
            return Result.Failure<FeatureFlag>(actor.Error);
        }

        var flag = new FeatureFlag(
            Guid.CreateVersion7(),
            normalizedKey,
            normalizedEnvironment,
            enabled,
            rolloutPercentage,
            roles.Value,
            killSwitch,
            normalizedDescription.Value,
            isPublic && FeatureFlagCatalog.IsPubliclyAllowlisted(normalizedKey),
            actor.Value,
            clock.UtcNow);

        return Result.Success(flag);
    }

    public Result Update(
        bool enabled,
        int rolloutPercentage,
        IReadOnlyCollection<string>? allowedRoles,
        bool killSwitch,
        string? description,
        string? updatedBy,
        int? expectedVersion,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);

        if (expectedVersion is null || expectedVersion.Value != Version)
        {
            return Result.Failure(Error.Conflict(
                "feature_flag.version_conflict",
                "The feature flag was modified by another writer. Reload it and retry."));
        }

        if (rolloutPercentage is < 0 or > 100)
        {
            return Result.Failure(Error.Validation(
                "feature_flag.rollout.invalid",
                "Rollout percentage must be between 0 and 100."));
        }

        var roles = NormalizeRoles(allowedRoles);
        if (roles.IsFailure)
        {
            return Result.Failure(roles.Error);
        }

        var normalizedDescription = NormalizeDescription(description);
        if (normalizedDescription.IsFailure)
        {
            return Result.Failure(normalizedDescription.Error);
        }

        var actor = NormalizeActor(updatedBy);
        if (actor.IsFailure)
        {
            return Result.Failure(actor.Error);
        }

        Enabled = enabled;
        RolloutPercentage = rolloutPercentage;
        AllowedRoles = roles.Value;
        KillSwitch = killSwitch;
        Description = normalizedDescription.Value;
        // Public visibility is a code-owned allowlist, never widened by a mutation.
        IsPublic = FeatureFlagCatalog.IsPubliclyAllowlisted(Key);
        UpdatedBy = actor.Value;
        UpdatedAt = clock.UtcNow;
        Version += 1;
        return Result.Success();
    }

    private static bool IsValidKey(string key)
    {
        if (key.Length is < 2 or > MaxKeyLength)
        {
            return false;
        }

        if (!char.IsAsciiLetterLower(key[0]) && !char.IsAsciiDigit(key[0]))
        {
            return false;
        }

        foreach (var ch in key)
        {
            if (!(char.IsAsciiLetterLower(ch) || char.IsAsciiDigit(ch) || ch is '.' or '_' or '-'))
            {
                return false;
            }
        }

        return true;
    }

    private static bool IsValidEnvironment(string environment)
    {
        if (environment.Length is < 1 or > MaxEnvironmentLength)
        {
            return false;
        }

        foreach (var ch in environment)
        {
            if (!(char.IsAsciiLetterLower(ch) || char.IsAsciiDigit(ch) || ch == '-'))
            {
                return false;
            }
        }

        return true;
    }

    private static Result<List<string>> NormalizeRoles(IReadOnlyCollection<string>? allowedRoles)
    {
        if (allowedRoles is null || allowedRoles.Count == 0)
        {
            return Result.Success(new List<string>());
        }

        var normalized = new List<string>();
        foreach (var raw in allowedRoles)
        {
            var value = (raw ?? string.Empty).Trim();
            if (value.Length == 0)
            {
                return Result.Failure<List<string>>(Error.Validation(
                    "feature_flag.allowed_roles.invalid",
                    "Allowed roles must not contain blank entries."));
            }

            var canonical = KnownRoles.FirstOrDefault(role => string.Equals(role, value, StringComparison.OrdinalIgnoreCase));
            if (canonical is null)
            {
                return Result.Failure<List<string>>(Error.Validation(
                    "feature_flag.allowed_roles.unknown",
                    $"'{value}' is not a known role."));
            }

            if (!normalized.Contains(canonical, StringComparer.Ordinal))
            {
                normalized.Add(canonical);
            }
        }

        if (normalized.Count > MaxRoles)
        {
            return Result.Failure<List<string>>(Error.Validation(
                "feature_flag.allowed_roles.too_many",
                $"At most {MaxRoles} roles may be allowed."));
        }

        return Result.Success(normalized);
    }

    private static Result<string?> NormalizeDescription(string? description)
    {
        if (string.IsNullOrWhiteSpace(description))
        {
            return Result.Success<string?>(null);
        }

        var value = description.Trim();
        if (value.Length > MaxDescriptionLength)
        {
            return Result.Failure<string?>(Error.Validation(
                "feature_flag.description.too_long",
                $"Description must be at most {MaxDescriptionLength} characters."));
        }

        return Result.Success<string?>(value);
    }

    private static Result<string> NormalizeActor(string? updatedBy)
    {
        var value = string.IsNullOrWhiteSpace(updatedBy) ? "system" : updatedBy.Trim();
        if (value.Length > MaxUpdatedByLength)
        {
            return Result.Failure<string>(Error.Validation(
                "feature_flag.updated_by.too_long",
                $"UpdatedBy must be at most {MaxUpdatedByLength} characters."));
        }

        return Result.Success(value);
    }
}
