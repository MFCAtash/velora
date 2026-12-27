using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class PlatformFeatureFlagApiTests : IAsyncDisposable
{
    private const string PublicPath = "/api/v1/platform/feature-flags";
    private const string AdminPath = "/api/v1/platform/admin/feature-flags";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(PlatformFeatureFlagApiTests));

    [DatabaseFact]
    public async Task Public_flags_are_allowlisted_with_content_on_and_cache_privately()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync(PublicPath);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("private", response.Headers.CacheControl?.ToString() ?? string.Empty);
        Assert.Contains("max-age=15", response.Headers.CacheControl?.ToString() ?? string.Empty);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var flags = document.RootElement.GetProperty("flags");
        Assert.False(flags.GetProperty("decision.compare").GetBoolean());
        Assert.True(flags.GetProperty("content.offline-pack").GetBoolean());
        Assert.True(flags.GetProperty("content.articles").GetBoolean());

        var keys = flags.EnumerateObject().Select(property => property.Name).ToArray();
        Assert.DoesNotContain("ai.assistant", keys);
        Assert.DoesNotContain("realtime.sse", keys);
        Assert.DoesNotContain("search.hybrid", keys);
        Assert.DoesNotContain("experience.3d", keys);
    }

    [DatabaseFact]
    public async Task Content_manager_updates_with_etag_optimistic_concurrency_and_audit()
    {
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var initial = await admin.Client.GetAsync($"{AdminPath}/decision.compare");
        Assert.Equal(HttpStatusCode.OK, initial.StatusCode);
        var initialEtag = initial.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(initialEtag));
        using var initialJson = JsonDocument.Parse(await initial.Content.ReadAsStringAsync());
        Assert.Equal(1, initialJson.RootElement.GetProperty("version").GetInt32());
        Assert.False(initialJson.RootElement.GetProperty("enabled").GetBoolean());

        // 428: mutations of an existing flag require If-Match.
        var missing = await admin.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "on" });
        Assert.Equal((HttpStatusCode)428, missing.StatusCode);
        AssertProblem(missing, "precondition.required");

        // 412: a stale/mismatched ETag is rejected.
        var wrong = await admin.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "on" },
            ifMatch: "\"stale\"");
        Assert.Equal(HttpStatusCode.PreconditionFailed, wrong.StatusCode);
        AssertProblem(wrong, "precondition.failed");

        var enable = await admin.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "on" },
            ifMatch: initialEtag);
        Assert.Equal(HttpStatusCode.OK, enable.StatusCode);
        var enabledEtag = enable.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(enabledEtag));
        Assert.NotEqual(initialEtag, enabledEtag);

        using var publicClient = _factory.CreateSecureClient();
        var publicOn = await ReadPublicFlagsAsync(publicClient);
        Assert.True(publicOn["decision.compare"]);

        // Stale writer: the first ETag no longer matches.
        var stale = await admin.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = false, rolloutPercentage = 0, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "rollback" },
            ifMatch: initialEtag);
        Assert.Equal(HttpStatusCode.PreconditionFailed, stale.StatusCode);

        // Kill switch wins even though enabled remains true.
        var killed = await admin.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = true, description = "kill" },
            ifMatch: enabledEtag);
        Assert.Equal(HttpStatusCode.OK, killed.StatusCode);
        var killedEtag = killed.Headers.ETag?.Tag;
        Assert.False((await ReadPublicFlagsAsync(publicClient))["decision.compare"]);

        // Rollback to off (0%) is immediate for the public endpoint.
        var rolledBack = await admin.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = false, rolloutPercentage = 0, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "off" },
            ifMatch: killedEtag);
        Assert.Equal(HttpStatusCode.OK, rolledBack.StatusCode);
        var rolledBackJson = await rolledBack.Content.ReadFromJsonAsync<FeatureFlagResponse>();
        Assert.NotNull(rolledBackJson);
        Assert.Equal(4, rolledBackJson!.Version);
        Assert.False((await ReadPublicFlagsAsync(publicClient))["decision.compare"]);

        using var scope = _factory.Services.CreateScope();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(Module: "Platform", Resource: "FeatureFlag"));
        Assert.Contains(
            events.Items,
            item => item.Action == "update"
                && item.Resource == "FeatureFlag"
                && item.Changes is not null
                && item.Changes.Contains("\"after\": \"off\"", StringComparison.Ordinal));
    }

    [DatabaseFact]
    public async Task Role_restricted_rollout_evaluates_per_caller_and_private_flags_never_leak()
    {
        await using var contentManager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var tco = await contentManager.Client.GetAsync($"{AdminPath}/decision.tco");
        var tcoEtag = tco.Headers.ETag?.Tag;
        Assert.Equal(HttpStatusCode.OK, tco.StatusCode);

        var restricted = await contentManager.PutJsonAsync(
            $"{AdminPath}/decision.tco",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = new[] { "ContentManager" }, killSwitch = false, description = "role only" },
            ifMatch: tcoEtag);
        Assert.Equal(HttpStatusCode.OK, restricted.StatusCode);

        // The signed-in ContentManager sees it; an anonymous caller does not.
        Assert.True((await ReadPublicFlagsAsync(contentManager.Client))["decision.tco"]);
        using var anonymous = _factory.CreateSecureClient();
        Assert.False((await ReadPublicFlagsAsync(anonymous))["decision.tco"]);

        // A customer does not match the allowed role.
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        Assert.False((await ReadPublicFlagsAsync(customer.Client))["decision.tco"]);

        // Private 6C flags are not addressable through the admin API (list, GET or PUT).
        var ai = await contentManager.Client.GetAsync($"{AdminPath}/ai.assistant");
        Assert.Equal(HttpStatusCode.NotFound, ai.StatusCode);
        var enabledPrivate = await contentManager.PutJsonAsync(
            $"{AdminPath}/ai.assistant",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "gated" });
        Assert.Equal(HttpStatusCode.NotFound, enabledPrivate.StatusCode);

        var adminList = await contentManager.Client.GetAsync(AdminPath);
        Assert.Equal(HttpStatusCode.OK, adminList.StatusCode);
        using var adminListJson = JsonDocument.Parse(await adminList.Content.ReadAsStringAsync());
        var adminKeys = adminListJson.RootElement.EnumerateArray().Select(item => item.GetProperty("key").GetString()).ToArray();
        Assert.Contains("decision.compare", adminKeys);
        Assert.DoesNotContain("ai.assistant", adminKeys);
        Assert.DoesNotContain("realtime.sse", adminKeys);

        var publicFlags = await ReadPublicFlagsAsync(anonymous);
        Assert.DoesNotContain("ai.assistant", publicFlags.Keys);
        Assert.False(publicFlags["decision.compare"]);
    }

    [DatabaseFact]
    public async Task Feature_flag_admin_endpoints_enforce_auth_and_permissions()
    {
        using var anonymous = _factory.CreateSecureClient();
        var unauthorized = await anonymous.GetAsync(AdminPath);
        Assert.Equal(HttpStatusCode.Unauthorized, unauthorized.StatusCode);

        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        var forbiddenCustomer = await customer.Client.GetAsync(AdminPath);
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenCustomer.StatusCode);

        await using var editor = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var forbiddenEditor = await editor.Client.GetAsync(AdminPath);
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenEditor.StatusCode);

        var editorPut = await editor.PutJsonAsync(
            $"{AdminPath}/decision.compare",
            new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "x" },
            ifMatch: "\"anything\"");
        Assert.Equal(HttpStatusCode.Forbidden, editorPut.StatusCode);
    }

    [DatabaseFact]
    public async Task Unknown_and_private_flag_keys_are_not_addressable_or_creatable()
    {
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        foreach (var key in new[] { "experimental.internal", "ai.assistant", "realtime.sse" })
        {
            var get = await admin.Client.GetAsync($"{AdminPath}/{key}");
            Assert.Equal(HttpStatusCode.NotFound, get.StatusCode);

            var put = await admin.PutJsonAsync(
                $"{AdminPath}/{key}",
                new { enabled = true, rolloutPercentage = 100, allowedRoles = Array.Empty<string>(), killSwitch = false, description = "internal" });
            Assert.Equal(HttpStatusCode.NotFound, put.StatusCode);

            var putWithIfMatch = await admin.PutJsonAsync(
                $"{AdminPath}/{key}",
                new { enabled = true, rolloutPercentage = 0, allowedRoles = Array.Empty<string>(), killSwitch = false, description = (string?)null },
                ifMatch: "\"123\"");
            Assert.Equal(HttpStatusCode.NotFound, putWithIfMatch.StatusCode);
        }

        using var anonymous = _factory.CreateSecureClient();
        var flags = await ReadPublicFlagsAsync(anonymous);
        Assert.DoesNotContain("experimental.internal", flags.Keys);
        Assert.DoesNotContain("ai.assistant", flags.Keys);
    }

    private static async Task<Dictionary<string, bool>> ReadPublicFlagsAsync(HttpClient client)
    {
        var response = await client.GetAsync(PublicPath);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.GetProperty("flags")
            .EnumerateObject()
            .ToDictionary(property => property.Name, property => property.Value.GetBoolean(), StringComparer.Ordinal);
    }

    private static void AssertProblem(HttpResponseMessage response, string expectedCode)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(response.Content.ReadAsStringAsync().GetAwaiter().GetResult());
        Assert.Equal(expectedCode, document.RootElement.GetProperty("code").GetString());
    }

    public ValueTask DisposeAsync()
    {
        _factory.Dispose();
        return ValueTask.CompletedTask;
    }

    private sealed record FeatureFlagResponse(
        string Key,
        string Environment,
        bool Enabled,
        int RolloutPercentage,
        string[] AllowedRoles,
        bool KillSwitch,
        string? Description,
        bool IsPublic,
        int Version,
        string UpdatedBy);
}
