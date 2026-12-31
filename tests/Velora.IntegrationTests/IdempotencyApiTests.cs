using System.Net;
using System.Net.Http.Json;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// End-to-end idempotency contract for the curated sensitive mutations (ADR-022): the header is
/// required, a same-key retry replays the original response instead of repeating the side effect,
/// and a same-key request with a different body is a <c>409</c>. Requires a real PostgreSQL
/// database (skipped otherwise).
/// </summary>
[DatabaseReset]
public sealed class IdempotencyApiTests : IAsyncDisposable
{
    private const string Path = "/api/v1/catalog/brands";
    private const string CsrfHeader = "X-CSRF-TOKEN";
    private const string IdempotencyHeader = "Idempotency-Key";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(IdempotencyApiTests));

    [DatabaseFact]
    public async Task Protected_endpoint_without_the_header_is_rejected()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await PostAsync(auth, Body(), key: null);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ProblemShape>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem!.Status);
        Assert.Equal("idempotency-key.required", problem.Code);
    }

    [DatabaseFact]
    public async Task Retrying_with_the_same_key_replays_the_original_response()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var key = Guid.NewGuid().ToString("N");
        var body = Body();

        var first = await PostAsync(auth, body, key);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var firstBody = await first.Content.ReadAsStringAsync();

        var retry = await PostAsync(auth, body, key);

        Assert.Equal(HttpStatusCode.Created, retry.StatusCode);
        Assert.Equal(firstBody, await retry.Content.ReadAsStringAsync());
        Assert.True(retry.Headers.TryGetValues("Idempotency-Replayed", out var replayed));
        Assert.Equal("true", replayed!.First());

        // The side effect ran once: exactly one brand carries the slug.
        var page = await auth.Client.GetFromJsonAsync<PagedBrands>($"{Path}?page=1&pageSize=50");
        Assert.NotNull(page);
        Assert.Single(page!.Items, brand => brand.Slug == body.Slug);
    }

    [DatabaseFact]
    public async Task Reusing_a_key_with_a_different_body_conflicts()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var key = Guid.NewGuid().ToString("N");

        var first = await PostAsync(auth, Body(), key);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var conflict = await PostAsync(auth, Body(), key);

        Assert.Equal(HttpStatusCode.Conflict, conflict.StatusCode);
        var problem = await conflict.Content.ReadFromJsonAsync<ProblemShape>();
        Assert.NotNull(problem);
        Assert.Equal("idempotency-key.conflict", problem!.Code);
    }

    [DatabaseFact]
    public async Task Same_key_from_two_users_is_scoped_per_authenticated_subject()
    {
        await using var customerA = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var customerB = await TestAuth.SignInAsync(_factory, Roles.Customer);
        var key = Guid.NewGuid().ToString("N");
        var body = new
        {
            vehicleId = "bmw-m5-g90-2026",
            customerName = "Scoped User",
            customerEmail = "scoped@example.com",
            customerPhone = "+989121234567",
            note = "same body for both customers",
        };

        var first = await PostAsync(customerA, body, key, "/api/v1/commerce/sales/purchase-requests");
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        var firstId = (await first.Content.ReadFromJsonAsync<IdShape>())!.Id;

        var second = await PostAsync(customerB, body, key, "/api/v1/commerce/sales/purchase-requests");
        Assert.Equal(HttpStatusCode.Created, second.StatusCode);
        Assert.False(second.Headers.Contains("Idempotency-Replayed"));
        var secondId = (await second.Content.ReadFromJsonAsync<IdShape>())!.Id;
        Assert.NotEqual(firstId, secondId);
    }

    [DatabaseFact]
    public async Task Unprotected_mutation_does_not_require_the_header()
    {
        await using var auth = await TestAuth.SignInAsync(_factory);

        // A cart mutation is idempotent-free; the header is optional there.
        var response = await PostAsync(auth, new { vehicleId = $"v-{Guid.NewGuid():N}" }, key: null, "/api/v1/commerce/cart/items");

        Assert.NotEqual(HttpStatusCode.BadRequest, response.StatusCode);
    }

    private static BrandInput Body() => new($"Brand {Guid.NewGuid():N}", $"test-brand-{Guid.NewGuid():N}"[..24], null);

    private static async Task<HttpResponseMessage> PostAsync(TestAuth auth, object body, string? key, string path = Path)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, await auth.RefreshCsrfAsync());
        if (key is not null)
        {
            request.Headers.Add(IdempotencyHeader, key);
        }

        return await auth.Client.SendAsync(request);
    }

    private sealed record BrandInput(string Name, string Slug, string? LogoUrl);

    private sealed record IdShape(Guid Id);

    private sealed record ProblemShape(string? Title, int? Status, string? Code);

    private sealed record BrandSummary(string Slug);

    private sealed record PagedBrands(IReadOnlyList<BrandSummary> Items, long TotalCount);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
