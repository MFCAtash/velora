using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.Content.Application.Articles;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Wave 1.1: public Content endpoints enforce content.articles / content.offline-pack on the
/// server. Disabled, kill-switched or role-restricted flags fail closed (404) and never rely
/// on the frontend FeatureGate alone.
/// </summary>
[DatabaseReset]
public sealed class ContentFeatureFlagEnforcementApiTests : IAsyncDisposable
{
    private const string FlagsAdminPath = "/api/v1/platform/admin/feature-flags";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(ContentFeatureFlagEnforcementApiTests));

    [DatabaseFact]
    public async Task Public_articles_fail_closed_when_flag_is_disabled_or_kill_switched()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        await PublishArticleAsync(manager, "flag-gate-guide");

        using var anon = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.OK, (await anon.GetAsync("/api/v1/content/articles?locale=en")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await anon.GetAsync("/api/v1/content/articles/flag-gate-guide?locale=en")).StatusCode);

        // Disable content.articles (enabled=false, rollout=0).
        var etag = await SetFlagAsync(manager, "content.articles", enabled: false, rollout: 0, killSwitch: false);

        var list = await anon.GetAsync("/api/v1/content/articles?locale=en");
        Assert.Equal(HttpStatusCode.NotFound, list.StatusCode);
        Assert.Equal("no-store", list.Headers.CacheControl?.ToString());
        AssertProblemCode(list, "content.feature_disabled");

        var detail = await anon.GetAsync("/api/v1/content/articles/flag-gate-guide?locale=en");
        Assert.Equal(HttpStatusCode.NotFound, detail.StatusCode);
        AssertProblemCode(detail, "content.feature_disabled");

        // Offline pack has its own flag and stays available.
        var pack = await anon.GetAsync("/api/v1/content/offline-pack?locale=en");
        Assert.Equal(HttpStatusCode.OK, pack.StatusCode);

        // Enabled but kill-switched is still off.
        await SetFlagAsync(manager, "content.articles", enabled: true, rollout: 100, killSwitch: true, etag);
        Assert.Equal(HttpStatusCode.NotFound, (await anon.GetAsync("/api/v1/content/articles?locale=en")).StatusCode);

        // Restore: enabled, rollout 100, kill switch off.
        await SetFlagAsync(manager, "content.articles", enabled: true, rollout: 100, killSwitch: false);
        Assert.Equal(HttpStatusCode.OK, (await anon.GetAsync("/api/v1/content/articles?locale=en")).StatusCode);

        // Disable offline pack only.
        await SetFlagAsync(manager, "content.offline-pack", enabled: false, rollout: 0, killSwitch: false);
        var blockedPack = await anon.GetAsync("/api/v1/content/offline-pack?locale=en");
        Assert.Equal(HttpStatusCode.NotFound, blockedPack.StatusCode);
        AssertProblemCode(blockedPack, "content.feature_disabled");
        Assert.Equal(HttpStatusCode.OK, (await anon.GetAsync("/api/v1/content/articles/flag-gate-guide?locale=en")).StatusCode);
    }

    [DatabaseFact]
    public async Task Role_restricted_article_flag_is_enforced_per_caller_and_never_publicly_cached()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        await PublishArticleAsync(manager, "role-gated-guide");

        await SetFlagAsync(
            manager,
            "content.articles",
            enabled: true,
            rollout: 100,
            killSwitch: false,
            allowedRoles: ["ContentManager"]);

        using var anon = _factory.CreateSecureClient();
        var anonymous = await anon.GetAsync("/api/v1/content/articles/role-gated-guide?locale=en");
        Assert.Equal(HttpStatusCode.NotFound, anonymous.StatusCode);

        // The matching role sees the article; the response must not be shared-cached.
        var allowed = await manager.Client.GetAsync("/api/v1/content/articles/role-gated-guide?locale=en");
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        Assert.Contains("private", allowed.Headers.CacheControl?.ToString() ?? string.Empty);

        // An authenticated caller without the role does not match.
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        var denied = await customer.Client.GetAsync("/api/v1/content/articles/role-gated-guide?locale=en");
        Assert.Equal(HttpStatusCode.NotFound, denied.StatusCode);
    }

    private static async Task PublishArticleAsync(TestAuth manager, string slug)
    {
        var created = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new
            {
                translations = new[]
                {
                    new
                    {
                        locale = "en",
                        slug,
                        title = "Flag gate guide",
                        summary = "Summary.",
                        blocks = new[] { new { type = "paragraph", text = "Body." } },
                    },
                },
            });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var article = await created.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.NotNull(article);

        var submit = await SendWithIfMatchAsync(
            manager, HttpMethod.Post, $"/api/v1/content/articles/{article!.Id}/submit-review", created.Headers.ETag!.Tag);
        Assert.Equal(HttpStatusCode.OK, submit.StatusCode);
        var publish = await SendWithIfMatchAsync(
            manager, HttpMethod.Post, $"/api/v1/content/articles/{article.Id}/publish", submit.Headers.ETag!.Tag);
        Assert.Equal(HttpStatusCode.OK, publish.StatusCode);
    }

    private static Task<HttpResponseMessage> SendWithIfMatchAsync(
        TestAuth auth, HttpMethod method, string path, string ifMatch) =>
        SendWithIfMatchAsync(auth, method, path, ifMatch, new { });

    private static async Task<HttpResponseMessage> SendWithIfMatchAsync(
        TestAuth auth, HttpMethod method, string path, string ifMatch, object body)
    {
        var request = new HttpRequestMessage(method, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        request.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        return await auth.Client.SendAsync(request);
    }

    private static async Task<string> SetFlagAsync(
        TestAuth manager,
        string key,
        bool enabled,
        int rollout,
        bool killSwitch,
        string? etag = null,
        string[]? allowedRoles = null)
    {
        var current = await manager.Client.GetAsync($"{FlagsAdminPath}/{key}");
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        var currentEtag = etag ?? current.Headers.ETag!.Tag;
        var response = await manager.PutJsonAsync(
            $"{FlagsAdminPath}/{key}",
            new
            {
                enabled,
                rolloutPercentage = rollout,
                allowedRoles = allowedRoles ?? Array.Empty<string>(),
                killSwitch,
                description = "integration flag gate test",
            },
            ifMatch: currentEtag);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return response.Headers.ETag!.Tag;
    }

    private static void AssertProblemCode(HttpResponseMessage response, string expectedCode)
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
}
