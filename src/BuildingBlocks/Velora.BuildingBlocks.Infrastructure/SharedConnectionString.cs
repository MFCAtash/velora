namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Lets a single operator variable point every module at the same database, matching the
/// variable the tooling in <c>tools/db/*</c> already honours (<c>VELORA_DB_URL</c>, then the
/// legacy <c>VELORA_DB</c>). On the supported no-Docker developer machine the value is set
/// once and the API follows it instead of requiring four separate connection strings.
/// </summary>
/// <remarks>
/// An explicit per-module <c>ConnectionStrings__&lt;Module&gt;</c> environment variable always
/// wins: <see cref="ResolveOverrides"/> never emits an override for a module supplied that way.
/// The overrides must be applied to the configuration <em>before</em> module registration,
/// because Identity decides between its EF and in-memory stores by reading its connection
/// string eagerly at registration time.
/// </remarks>
public static class SharedConnectionString
{
    /// <summary>Modules whose connection string participates in the shared override.</summary>
    public static readonly string[] Modules = ["Catalog", "Commerce", "Inventory", "Identity", "Platform", "Content"];

    /// <summary>Operator variables, in precedence order (first non-blank wins).</summary>
    public static readonly string[] Variables = ["VELORA_DB_URL", "VELORA_DB"];

    /// <summary>Reads the first non-blank shared value, or <see langword="null"/> when none is set.</summary>
    public static string? ReadSharedValue(Func<string, string?> readEnvironment)
    {
        ArgumentNullException.ThrowIfNull(readEnvironment);

        foreach (var name in Variables)
        {
            var value = readEnvironment(name);
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value.Trim();
            }
        }

        return null;
    }

    /// <summary>
    /// Computes the configuration overrides (<c>ConnectionStrings:&lt;Module&gt;</c> → shared value)
    /// for every module that has no explicit <c>ConnectionStrings__&lt;Module&gt;</c> environment
    /// variable. Returns an empty map when no shared variable is set, so the existing
    /// appsettings/compose defaults apply untouched.
    /// </summary>
    public static IReadOnlyDictionary<string, string> ResolveOverrides(Func<string, string?> readEnvironment)
    {
        ArgumentNullException.ThrowIfNull(readEnvironment);

        var shared = ReadSharedValue(readEnvironment);
        if (shared is null)
        {
            return new Dictionary<string, string>(StringComparer.Ordinal);
        }

        var overrides = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var module in Modules)
        {
            if (string.IsNullOrWhiteSpace(readEnvironment($"ConnectionStrings__{module}")))
            {
                overrides[$"ConnectionStrings:{module}"] = shared;
            }
        }

        return overrides;
    }
}
