using System.Net;
using System.Net.Http.Json;
using Velora.Catalog.Application.Brands;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class BrandsApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(BrandsApiTests));
    [DatabaseFact]
    public async Task Health_live_returns_ok()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/health/live");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [DatabaseFact]
    public async Task List_brands_returns_seeded_items()
    {
        using var client = _factory.CreateSecureClient();

        var page = await client.GetFromJsonAsync<PagedBrands>("/api/v1/catalog/brands?page=1&pageSize=50");

        Assert.NotNull(page);
        Assert.True(page!.TotalCount >= 3);
        Assert.Contains(page.Items, brand => brand.Slug == "bmw");
    }

    [DatabaseFact]
    public async Task Create_then_get_returns_the_brand()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var slug = $"test-brand-{Guid.NewGuid():N}"[..24];

        var create = await auth.PostJsonAsync(
            "/api/v1/catalog/brands",
            new { name = "Test Brand", slug, logoUrl = (string?)null });

        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var id = await create.Content.ReadFromJsonAsync<Guid>();
        Assert.NotEqual(Guid.Empty, id);

        var brand = await auth.Client.GetFromJsonAsync<BrandDto>($"/api/v1/catalog/brands/{id}");

        Assert.NotNull(brand);
        Assert.Equal(slug, brand!.Slug);
        Assert.Equal("Test Brand", brand.Name);
    }

    [DatabaseFact]
    public async Task Create_with_duplicate_slug_returns_conflict()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var slug = $"dup-brand-{Guid.NewGuid():N}"[..22];

        var first = await auth.PostJsonAsync(
            "/api/v1/catalog/brands",
            new { name = "Dup Brand", slug, logoUrl = (string?)null });
        var second = await auth.PostJsonAsync(
            "/api/v1/catalog/brands",
            new { name = "Dup Brand 2", slug, logoUrl = (string?)null });

        Assert.Equal(HttpStatusCode.Created, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [DatabaseFact]
    public async Task Create_with_invalid_payload_returns_validation_problem()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await auth.PostJsonAsync(
            "/api/v1/catalog/brands",
            new { name = "", slug = "invalid slug!", logoUrl = (string?)null });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        // The shared validation problem carries field-level `errors` plus request context (ADR-021).
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemShape>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem!.Status);
        // Standard RFC 9457 validation title (not the bare reason phrase); errors carry the fields.
        Assert.Equal("One or more validation errors occurred.", problem.Title);
        Assert.NotNull(problem.Errors);
        Assert.NotEmpty(problem.Errors!);
        Assert.Equal("/api/v1/catalog/brands", problem.Instance);
        Assert.False(string.IsNullOrWhiteSpace(problem.TraceId));
    }

    private sealed record PagedBrands(IReadOnlyList<BrandDto> Items, long TotalCount);

    private sealed record ValidationProblemShape(
        string? Title,
        int? Status,
        string? Instance,
        string? TraceId,
        Dictionary<string, string[]>? Errors);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
