using Velora.BuildingBlocks.Infrastructure;

namespace Velora.UnitTests.BuildingBlocks;

/// <summary>
/// A single operator variable (<c>VELORA_DB_URL</c>, then the legacy <c>VELORA_DB</c>) points
/// every module at the same database, which is exactly what the <c>tools/db/*</c> scripts honour.
/// An explicit <c>ConnectionStrings__&lt;Module&gt;</c> environment variable must always win.
/// </summary>
public sealed class SharedConnectionStringTests
{
    private const string Shared = "Host=127.0.0.1;Port=55432;Database=velora;Username=velora;Password=velora_dev";

    private static Func<string, string?> Env(params (string Key, string? Value)[] values)
    {
        var map = values.ToDictionary(v => v.Key, v => v.Value, StringComparer.Ordinal);
        return name => map.TryGetValue(name, out var value) ? value : null;
    }

    [Fact]
    public void No_shared_variable_yields_no_overrides()
    {
        var overrides = SharedConnectionString.ResolveOverrides(Env());

        Assert.Empty(overrides);
    }

    [Fact]
    public void Shared_variable_overrides_all_modules()
    {
        var overrides = SharedConnectionString.ResolveOverrides(Env(("VELORA_DB_URL", Shared)));

        Assert.Equal(SharedConnectionString.Modules.Length, overrides.Count);
        foreach (var module in SharedConnectionString.Modules)
        {
            Assert.Equal(Shared, overrides[$"ConnectionStrings:{module}"]);
        }
    }

    [Fact]
    public void Explicit_per_module_variable_is_never_overridden()
    {
        const string explicitCatalog = "Host=db;Database=velora;Username=velora;Password=other";
        var overrides = SharedConnectionString.ResolveOverrides(Env(
            ("VELORA_DB_URL", Shared),
            ("ConnectionStrings__Catalog", explicitCatalog)));

        Assert.False(overrides.ContainsKey("ConnectionStrings:Catalog"));
        Assert.Equal(Shared, overrides["ConnectionStrings:Commerce"]);
        Assert.Equal(Shared, overrides["ConnectionStrings:Inventory"]);
        Assert.Equal(Shared, overrides["ConnectionStrings:Identity"]);
    }

    [Fact]
    public void Legacy_variable_is_used_when_the_preferred_one_is_absent()
    {
        var overrides = SharedConnectionString.ResolveOverrides(Env(("VELORA_DB", Shared)));

        Assert.Equal(Shared, overrides["ConnectionStrings:Catalog"]);
    }

    [Fact]
    public void Preferred_variable_wins_over_the_legacy_one()
    {
        var shared = SharedConnectionString.ReadSharedValue(Env(
            ("VELORA_DB_URL", Shared),
            ("VELORA_DB", "Host=legacy")));

        Assert.Equal(Shared, shared);
    }

    [Fact]
    public void Blank_values_are_ignored()
    {
        var shared = SharedConnectionString.ReadSharedValue(Env(
            ("VELORA_DB_URL", "   "),
            ("VELORA_DB", Shared)));

        Assert.Equal(Shared, shared);
    }

    [Fact]
    public void Value_is_trimmed()
    {
        var shared = SharedConnectionString.ReadSharedValue(Env(("VELORA_DB_URL", $"  {Shared}  ")));

        Assert.Equal(Shared, shared);
    }

    [Fact]
    public void ReadSharedValue_rejects_a_null_reader()
    {
        Assert.Throws<ArgumentNullException>(() => SharedConnectionString.ReadSharedValue(null!));
    }
}
