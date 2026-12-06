namespace Velora.BuildingBlocks.Infrastructure.DesignTime;

/// <summary>
/// Resolves the connection string used by <c>dotnet ef</c> at design time (scaffolding,
/// <c>migrations script</c>, <c>database update</c>).
/// </summary>
/// <remarks>
/// <para>
/// The design-time factory is what <c>dotnet ef</c> actually uses when the startup project is
/// the module itself, so it must honour the same environment variables the deploy job sets.
/// Previously Catalog/Commerce ignored them and Identity/Inventory hardcoded a local password,
/// which meant a migration job could silently target the wrong database.
/// </para>
/// <para>
/// Precedence: <c>VELORA_&lt;MODULE&gt;_CONNECTION</c>, <c>ConnectionStrings__&lt;Module&gt;</c>,
/// <c>VELORA_DB</c>, <c>ConnectionStrings__Catalog</c>, then a local-only fallback. The fallback
/// is never valid outside a developer machine and is refused by the startup configuration guard
/// in non-development environments.
/// </para>
/// </remarks>
public static class DesignTimeConnection
{
    public const string LocalFallback =
        "Host=localhost;Port=5432;Database=velora;Username=velora;Password=velora_dev";

    public static string Resolve(string module)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(module);

        var candidates = new[]
        {
            $"VELORA_{module.ToUpperInvariant()}_CONNECTION",
            $"ConnectionStrings__{module}",
            "VELORA_DB",
            "ConnectionStrings__Catalog",
        };

        foreach (var name in candidates)
        {
            var value = Environment.GetEnvironmentVariable(name);
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value;
            }
        }

        return LocalFallback;
    }
}
