using System.Net;
using System.Net.Http.Json;
using System.Text;
using Velora.Catalog.Application.Vehicles;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>Per-user Garage + Collections + Notes + Saved Searches: ownership anti-IDOR, CSRF, PII guardrails.</summary>
[DatabaseReset]
public sealed class Phase4UserDiscoveryTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(Phase4UserDiscoveryTests));

    [DatabaseFact]
    public async Task Collections_Notes_Vehicles_AreOwnerScoped_AndNoDouble()
    {
        await using var alice = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var bob = await TestAuth.SignInAsync(_factory, Roles.Customer);

        var created = await alice.PostJsonAsync("/api/v1/catalog/me/collections", new { name = "Garage" });
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var collection = await created.Content.ReadFromJsonAsync<UserCollectionDto>();
        Assert.NotNull(collection);
        var collectionId = collection!.Id;

        var add = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/bmw-m5-g90-2026", new { note = "بررسی مجدد تیپ و منابع" });
        Assert.Equal(HttpStatusCode.NoContent, add.StatusCode);

        // no-double: re-add same vehicle doesn't duplicate; note provided updates.
        var readd = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/bmw-m5-g90-2026", new { note = "یادداشت به‌روز" });
        Assert.Equal(HttpStatusCode.NoContent, readd.StatusCode);

        var note = await SendCsrfAsync(alice, HttpMethod.Put, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/bmw-m5-g90-2026/note", new { note = "یادداشت محرمانه‌ی کاربر" });
        Assert.Equal(HttpStatusCode.NoContent, note.StatusCode);

        var aliceCollections = await alice.Client.GetFromJsonAsync<IReadOnlyList<UserCollectionDto>>("/api/v1/catalog/me/collections");
        var garage = Assert.Single(aliceCollections!);
        var vehicle = Assert.Single(garage.Vehicles);
        Assert.Equal("bmw-m5-g90-2026", vehicle.VehicleId);
        Assert.Equal("یادداشت محرمانه‌ی کاربر", vehicle.Note);

        // Jaguar Type 00 (concept) was retired from the catalog in the storefront
        // refresh, so its id is now an unknown/invented vehicle like any other.
        var retiredConcept = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/jaguar-type-00-concept-2026", new { note = (string?)null });
        Assert.Equal(HttpStatusCode.Forbidden, retiredConcept.StatusCode);

        // Unknown/invented vehicle ids are rejected.
        var invented = await SendCsrfAsync(alice, HttpMethod.Post, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/not-a-vehicle", new { note = (string?)null });
        Assert.Equal(HttpStatusCode.Forbidden, invented.StatusCode);

        // Object-level anti-IDOR: Bob cannot see Alice's collection, nor read/write/delete it by Guid.
        var bobCollections = await bob.Client.GetFromJsonAsync<IReadOnlyList<UserCollectionDto>>("/api/v1/catalog/me/collections");
        Assert.Empty(bobCollections!);

        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Delete, $"/api/v1/catalog/me/collections/{collectionId}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Put, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/bmw-m5-g90-2026/note", new { note = "steal" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Post, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/tesla-model-s-plaid-2026", new { note = (string?)null })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Delete, $"/api/v1/catalog/me/collections/{collectionId}/vehicles/bmw-m5-g90-2026", null)).StatusCode);

        // Alice's data remains intact after Bob attempts.
        aliceCollections = await alice.Client.GetFromJsonAsync<IReadOnlyList<UserCollectionDto>>("/api/v1/catalog/me/collections");
        Assert.Contains(aliceCollections!.Single().Vehicles, v => v.VehicleId == "bmw-m5-g90-2026" && v.Note == "یادداشت محرمانه‌ی کاربر");
    }

    [DatabaseFact]
    public async Task SavedSearches_AreOwnerScoped_Sanitized_CsrfProtected()
    {
        await using var alice = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var bob = await TestAuth.SignInAsync(_factory, Roles.Customer);

        var paramsPayload = new Dictionary<string, string>
        {
            ["brand"] = "bmw",
            ["search"] = "BMW M5",
            ["bodyType"] = "SUV",
            ["fuelType"] = "Electric",
            ["sort"] = "power",
            ["view"] = "list",
            ["evil"] = "DROP",
        };

        var created = await alice.PostJsonAsync("/api/v1/catalog/me/saved-searches", new { name = "BMW electric SUV", @params = paramsPayload });
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var saved = await created.Content.ReadFromJsonAsync<UserSavedSearchDto>();
        Assert.NotNull(saved);
        Assert.True(saved!.Params.ContainsKey("brand"));
        Assert.False(saved.Params.ContainsKey("evil"));
        Assert.Equal("bmw", saved.Params["brand"]);

        var aliceList = await alice.Client.GetFromJsonAsync<IReadOnlyList<UserSavedSearchDto>>("/api/v1/catalog/me/saved-searches");
        Assert.Single(aliceList!);
        var bobList = await bob.Client.GetFromJsonAsync<IReadOnlyList<UserSavedSearchDto>>("/api/v1/catalog/me/saved-searches");
        Assert.Empty(bobList!);

        Assert.Equal(HttpStatusCode.Forbidden, (await SendCsrfAsync(bob, HttpMethod.Delete, $"/api/v1/catalog/me/saved-searches/{saved.Id}", null)).StatusCode);
        Assert.Single((await alice.Client.GetFromJsonAsync<IReadOnlyList<UserSavedSearchDto>>("/api/v1/catalog/me/saved-searches"))!);

        Assert.Equal(HttpStatusCode.NoContent, (await SendCsrfAsync(alice, HttpMethod.Delete, $"/api/v1/catalog/me/saved-searches/{saved.Id}", null)).StatusCode);
        Assert.Empty((await alice.Client.GetFromJsonAsync<IReadOnlyList<UserSavedSearchDto>>("/api/v1/catalog/me/saved-searches"))!);

        // CSRF rejection for unsafe verb without token.
        var noCsrf = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/me/saved-searches")
        {
            Content = new StringContent("{\"name\":\"x\",\"params\":{}}", Encoding.UTF8, "application/json"),
        };
        Assert.Equal(HttpStatusCode.BadRequest, (await alice.Client.SendAsync(noCsrf)).StatusCode);
    }

    [DatabaseFact]
    public async Task Notes_RejectObviousPii_Secrets_Phone_Email_Card_AndUnauthenticatedAccess()
    {
        await using var alice = await TestAuth.SignInAsync(_factory, Roles.Customer);

        var created = await alice.PostJsonAsync("/api/v1/catalog/me/collections", new { name = "Private notes" });
        var collection = await created.Content.ReadFromJsonAsync<UserCollectionDto>();
        var collectionId = collection!.Id;
        var addPath = $"/api/v1/catalog/me/collections/{collectionId}/vehicles/bmw-m5-g90-2026";

        foreach (var prohibited in new[]
                 {
                     "email me at person@example.com",
                     "call +989121234567",
                     "card 4111 1111 1111 1111",
                     "ghp_" + new string('a', 32),
                 })
        {
            var response = await SendCsrfAsync(alice, HttpMethod.Post, addPath, new { note = prohibited });
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/v1/catalog/me/collections")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/v1/catalog/me/saved-searches")).StatusCode);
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

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
