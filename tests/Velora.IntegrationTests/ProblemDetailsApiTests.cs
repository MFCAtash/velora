using System.Net;
using System.Net.Http.Json;
using System.Text;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// End-to-end proof of the unified RFC 9457 problem contract (ADR-020): a real domain failure
/// and a real middleware rejection both return the same shape with a machine <c>code</c>,
/// an <c>instance</c> and a <c>traceId</c>.
/// </summary>
[DatabaseReset]
public sealed class ProblemDetailsApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(ProblemDetailsApiTests));

    [DatabaseFact]
    public async Task NotFound_problem_has_the_unified_rfc9457_shape()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/catalog/brands/00000000-0000-0000-0000-000000000001");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<ProblemShape>();
        Assert.NotNull(problem);
        Assert.Equal(404, problem!.Status);
        Assert.Equal("Not Found", problem.Title);
        Assert.Equal("https://velora.example/problems/brand.not_found", problem.Type);
        Assert.Equal("brand.not_found", problem.Code);
        Assert.Equal("/api/v1/catalog/brands/00000000-0000-0000-0000-000000000001", problem.Instance);
        Assert.False(string.IsNullOrWhiteSpace(problem.TraceId));
    }

    [DatabaseFact]
    public async Task Unsafe_verb_without_csrf_returns_an_antiforgery_problem()
    {
        using var client = _factory.CreateSecureClient();
        using var content = new StringContent(
            "{\"email\":\"problem-shape@example.com\",\"password\":\"Sup3rSecret!Pass\"}",
            Encoding.UTF8,
            "application/json");

        var response = await client.PostAsync("/api/v1/auth/register", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemShape>();
        Assert.NotNull(problem);
        Assert.Equal("Bad Request", problem!.Title);
        Assert.Equal("antiforgery.invalid", problem.Code);
        Assert.Equal("https://velora.example/problems/antiforgery.invalid", problem.Type);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    private sealed record ProblemShape(
        string? Type,
        string? Title,
        int? Status,
        string? Detail,
        string? Instance,
        string? Code,
        string? TraceId);
}
