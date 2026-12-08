using System.Net;
using System.Net.Http.Json;
using System.Text;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>Per-user alerts: rules, matching, notifications, no-double, read/unread, anti-IDOR + CSRF.</summary>
[DatabaseReset]
public sealed class Phase4AlertsTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(Phase4AlertsTests));

    [DatabaseFact]
    public async Task SavedSearchRule_Matches_VerifiedCatalog_NoDouble_Notifications_ReadUnread_AndIdor()
    {
        await using var alice = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var bob = await TestAuth.SignInAsync(_factory, Roles.Customer);

        var createRule = await alice.PostJsonAsync("/api/v1/catalog/me/alerts/rules", new
        {
            name = "BMW match",
            @params = new Dictionary<string, string>
            {
                ["search"] = "BMW",
                ["brand"] = "bmw",
                ["evil"] = "DROP",
            },
            isActive = true,
        });
        Assert.Equal(HttpStatusCode.OK, createRule.StatusCode);

        var rule = await createRule.Content.ReadFromJsonAsync<AlertRule>();
        Assert.NotNull(rule);
        Assert.True(rule!.IsActive);
        Assert.Contains("search", rule.Params.Keys);
        Assert.DoesNotContain("evil", rule.Params.Keys);

        var firstCheck = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/alerts/rules/{rule.Id}/check", null);
        Assert.Equal(HttpStatusCode.OK, firstCheck.StatusCode);
        var firstInserted = await firstCheck.Content.ReadFromJsonAsync<int>();
        Assert.True(firstInserted >= 1);

        var notificationsAfterFirst = await alice.Client.GetFromJsonAsync<IReadOnlyList<AlertNotification>>("/api/v1/catalog/me/alerts/notifications?limit=100");
        Assert.NotNull(notificationsAfterFirst);
        Assert.NotEmpty(notificationsAfterFirst!);
        Assert.All(notificationsAfterFirst!, n => Assert.False(n.IsRead));
        Assert.All(notificationsAfterFirst!, n => Assert.Equal("MatchingVehicle", n.EventType));
        Assert.Contains(notificationsAfterFirst!, n => n.VehicleId.StartsWith("bmw", StringComparison.OrdinalIgnoreCase));
        Assert.DoesNotContain(notificationsAfterFirst!, n => n.VehicleId.Contains("not-a-vehicle", StringComparison.OrdinalIgnoreCase));

        var noDoubleCheck = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/alerts/rules/{rule.Id}/check", null);
        var noDoubleInserted = await noDoubleCheck.Content.ReadFromJsonAsync<int>();
        Assert.Equal(0, noDoubleInserted);

        var notificationsAfterSecond = await alice.Client.GetFromJsonAsync<IReadOnlyList<AlertNotification>>("/api/v1/catalog/me/alerts/notifications?limit=100");
        Assert.Equal(notificationsAfterFirst!.Count, notificationsAfterSecond!.Count);   // no-double

        // Object-level anti-IDOR.
        var bobRules = await bob.Client.GetFromJsonAsync<IReadOnlyList<AlertRule>>("/api/v1/catalog/me/alerts/rules");
        Assert.Empty(bobRules!);
        var bobNotifications = await bob.Client.GetFromJsonAsync<IReadOnlyList<AlertNotification>>("/api/v1/catalog/me/alerts/notifications?limit=100");
        Assert.Empty(bobNotifications!);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Put, $"/api/v1/catalog/me/alerts/rules/{rule.Id}/active", new { isActive = false })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Delete, $"/api/v1/catalog/me/alerts/rules/{rule.Id}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Post, $"/api/v1/catalog/me/alerts/rules/{rule.Id}/check", null)).StatusCode);

        var firstNotification = notificationsAfterFirst![0];
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Post, $"/api/v1/catalog/me/alerts/notifications/{firstNotification.Id}/read", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Delete, $"/api/v1/catalog/me/alerts/notifications/{firstNotification.Id}", null)).StatusCode);

        // Read/unread + read-all.
        Assert.Equal(HttpStatusCode.NoContent, (await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/alerts/notifications/{firstNotification.Id}/read", null)).StatusCode);
        var unread = await alice.Client.GetFromJsonAsync<IReadOnlyList<AlertNotification>>("/api/v1/catalog/me/alerts/notifications?unreadOnly=true&limit=100");
        Assert.DoesNotContain(unread!, n => n.Id == firstNotification.Id);
        var readOne = (await alice.Client.GetFromJsonAsync<IReadOnlyList<AlertNotification>>("/api/v1/catalog/me/alerts/notifications?limit=100"))!.Single(n => n.Id == firstNotification.Id);
        Assert.True(readOne.IsRead);
        Assert.NotNull(readOne.ReadAt);

        var markAll = await SendCsrfAsync(alice, HttpMethod.Post, "/api/v1/catalog/me/alerts/notifications/read-all", null);
        Assert.Equal(HttpStatusCode.OK, markAll.StatusCode);
        var unreadAfterAll = await alice.Client.GetFromJsonAsync<IReadOnlyList<AlertNotification>>("/api/v1/catalog/me/alerts/notifications?unreadOnly=true&limit=100");
        Assert.Empty(unreadAfterAll!);

        // Disable + check returns 0 (even though no new un-notified matching vehicle is added).
        Assert.Equal(HttpStatusCode.NoContent, (await SendCsrfAsync(alice, HttpMethod.Put, $"/api/v1/catalog/me/alerts/rules/{rule.Id}/active", new { isActive = false })).StatusCode);
        var disabledCheck = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/alerts/rules/{rule.Id}/check", null);
        var disabledInserted = await disabledCheck.Content.ReadFromJsonAsync<int>();
        Assert.Equal(0, disabledInserted);

        // Remove notification + rule.
        Assert.Equal(HttpStatusCode.NoContent, (await SendCsrfAsync(alice, HttpMethod.Delete, $"/api/v1/catalog/me/alerts/notifications/{firstNotification.Id}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await SendCsrfAsync(alice, HttpMethod.Delete, $"/api/v1/catalog/me/alerts/rules/{rule.Id}", null)).StatusCode);
    }

    [DatabaseFact]
    public async Task Alerts_RequireCsrf_AndRejectPii_AndRequireAuth()
    {
        await using var alice = await TestAuth.SignInAsync(_factory, Roles.Customer);

        var noCsrf = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/me/alerts/rules")
        {
            Content = new StringContent("{\"name\":\"x\",\"params\":{},\"isActive\":true}", Encoding.UTF8, "application/json"),
        };
        Assert.Equal(HttpStatusCode.BadRequest, (await alice.Client.SendAsync(noCsrf)).StatusCode);

        var prohibited = await alice.PostJsonAsync("/api/v1/catalog/me/alerts/rules", new
        {
            name = "BMW",
            @params = new Dictionary<string, string> { ["search"] = "email person@example.com" },
            isActive = true,
        });
        Assert.Equal(HttpStatusCode.BadRequest, prohibited.StatusCode);

        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/v1/catalog/me/alerts/rules")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/v1/catalog/me/alerts/notifications")).StatusCode);
    }

    private static async Task<HttpResponseMessage> SendCsrfAsync(TestAuth auth, HttpMethod method, string path, object? body)
    {
        var request = new HttpRequestMessage(method, path);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        return await auth.Client.SendAsync(request);
    }

    private sealed record AlertRule(Guid Id, string Name, IReadOnlyDictionary<string, string> Params, bool IsActive, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt);

    private sealed record AlertNotification(
        Guid Id,
        Guid RuleId,
        string VehicleId,
        string Title,
        string Body,
        string EventType,
        DateTimeOffset CreatedAt,
        bool IsRead,
        DateTimeOffset? ReadAt);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
