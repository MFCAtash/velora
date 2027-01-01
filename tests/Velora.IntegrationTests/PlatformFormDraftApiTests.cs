using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;
using Velora.Platform.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Wave 1.2: authenticated owner-scoped server form drafts with 24h TTL, size validation and
/// strong ETag / If-Match optimistic concurrency.
/// </summary>
[DatabaseReset]
public sealed class PlatformFormDraftApiTests : IAsyncDisposable
{
    private const string BasePath = "/api/v1/platform/drafts";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(PlatformFormDraftApiTests));

    [DatabaseFact]
    public async Task Draft_lifecycle_is_owner_scoped_and_requires_etag_on_update()
    {
        await using var owner = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var other = await TestAuth.SignInAsync(_factory, Roles.Customer);

        var create = await owner.PutJsonAsync(
            $"{BasePath}/alert-rule",
            new { schemaVersion = 1, data = new { name = "GT", brand = "bmw" } });
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var createdAt = create.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(createdAt));
        Assert.Contains("no-store", create.Headers.CacheControl?.ToString() ?? string.Empty);

        var loaded = await owner.Client.GetAsync($"{BasePath}/alert-rule");
        Assert.Equal(HttpStatusCode.OK, loaded.StatusCode);
        Assert.Equal(createdAt, loaded.Headers.ETag?.Tag);
        using (var json = JsonDocument.Parse(await loaded.Content.ReadAsStringAsync()))
        {
            Assert.Equal("alert-rule", json.RootElement.GetProperty("key").GetString());
            Assert.Equal(1, json.RootElement.GetProperty("revision").GetInt32());
            Assert.Equal("GT", json.RootElement.GetProperty("data").GetProperty("name").GetString());
            Assert.False(string.IsNullOrWhiteSpace(json.RootElement.GetProperty("expiresAt").GetString()));
        }

        // Another authenticated user can never see or touch the owner's draft.
        var otherGet = await other.Client.GetAsync($"{BasePath}/alert-rule");
        Assert.Equal(HttpStatusCode.NotFound, otherGet.StatusCode);
        var otherPut = await other.PutJsonAsync(
            $"{BasePath}/alert-rule",
            new { schemaVersion = 1, data = new { name = "Other" } });
        Assert.Equal(HttpStatusCode.Created, otherPut.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.Client.GetAsync($"{BasePath}/alert-rule")).StatusCode);

        // Existing draft needs If-Match; missing -> 428, stale -> 412.
        var missing = await owner.PutJsonAsync(
            $"{BasePath}/alert-rule",
            new { schemaVersion = 1, data = new { name = "NoIfMatch" } });
        Assert.Equal((HttpStatusCode)428, missing.StatusCode);

        var stale = await owner.PutJsonAsync(
            $"{BasePath}/alert-rule",
            new { schemaVersion = 1, data = new { name = "Stale" } },
            ifMatch: "\"stale\"");
        Assert.Equal(HttpStatusCode.PreconditionFailed, stale.StatusCode);

        var updated = await owner.PutJsonAsync(
            $"{BasePath}/alert-rule",
            new { schemaVersion = 1, data = new { name = "GT M" } },
            ifMatch: createdAt);
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        var updatedEtag = updated.Headers.ETag?.Tag;
        Assert.NotEqual(createdAt, updatedEtag);
        using (var json = JsonDocument.Parse(await updated.Content.ReadAsStringAsync()))
        {
            Assert.Equal(2, json.RootElement.GetProperty("revision").GetInt32());
        }

        // Stale writer is rejected after another successful update.
        var staleAgain = await owner.PutJsonAsync(
            $"{BasePath}/alert-rule",
            new { schemaVersion = 1, data = new { name = "Lost" } },
            ifMatch: createdAt);
        Assert.Equal(HttpStatusCode.PreconditionFailed, staleAgain.StatusCode);

        var delete = await DeleteAsync(owner, $"{BasePath}/alert-rule");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.Client.GetAsync($"{BasePath}/alert-rule")).StatusCode);
        // Idempotent delete of a missing draft.
        Assert.Equal(HttpStatusCode.NoContent, (await DeleteAsync(owner, $"{BasePath}/alert-rule")).StatusCode);
        // Missing CSRF token is rejected on unsafe verbs.
        var noCsrf = await owner.Client.DeleteAsync($"{BasePath}/alert-rule");
        Assert.Equal(HttpStatusCode.BadRequest, noCsrf.StatusCode);
    }

    [DatabaseFact]
    public async Task Draft_validation_auth_and_expiry_are_enforced()
    {
        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync($"{BasePath}/alert-rule")).StatusCode);

        await using var owner = await TestAuth.SignInAsync(_factory, Roles.Customer);

        // Invalid key, non-object data, oversized payload and unknown schema version.
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await owner.PutJsonAsync($"{BasePath}/Bad_Key", new { schemaVersion = 1, data = new { name = "x" } })).StatusCode);
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await owner.Client.GetAsync($"{BasePath}/Bad_Key")).StatusCode);
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await owner.PutJsonAsync($"{BasePath}/alert-rule", new { schemaVersion = 1, data = new[] { 1, 2, 3 } })).StatusCode);
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await owner.PutJsonAsync($"{BasePath}/alert-rule", new { schemaVersion = 0, data = new { name = "x" } })).StatusCode);
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await owner.PutJsonAsync(
                $"{BasePath}/alert-rule",
                new { schemaVersion = 1, data = new { note = new string('x', 20_001) } })).StatusCode);

        // Seed an already expired row directly, then verify it is invisible and removed on read.
        var create = await owner.PutJsonAsync(
            $"{BasePath}/purchase-request",
            new { schemaVersion = 1, data = new { note = "expired soon" } });
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PlatformDbContext>();
            await db.Database.ExecuteSqlRawAsync(
                "UPDATE platform.form_drafts SET expires_at = now() - interval '1 minute' WHERE key = 'purchase-request'");
        }

        Assert.Equal(HttpStatusCode.NotFound, (await owner.Client.GetAsync($"{BasePath}/purchase-request")).StatusCode);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PlatformDbContext>();
            Assert.Equal(0, await db.FormDrafts.CountAsync(draft => draft.Key == "purchase-request"));
        }

        // Expired key can be created again without If-Match.
        var recreated = await owner.PutJsonAsync(
            $"{BasePath}/purchase-request",
            new { schemaVersion = 1, data = new { note = "fresh" } });
        Assert.Equal(HttpStatusCode.Created, recreated.StatusCode);
    }

    private static async Task<HttpResponseMessage> DeleteAsync(TestAuth auth, string path)
    {
        using var request = new HttpRequestMessage(HttpMethod.Delete, path);
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        return await auth.Client.SendAsync(request);
    }

    public ValueTask DisposeAsync()
    {
        _factory.Dispose();
        return ValueTask.CompletedTask;
    }
}
