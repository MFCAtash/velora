using System.Net;
using System.Net.Http.Json;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Production rate-limit policy remains active; tests only run it in an isolated test server.
/// A rejection must be the same RFC 9457 problem every other failure uses (ADR-021), with a
/// <c>Retry-After</c> hint — never the framework's empty 429 body.
/// </summary>
[DatabaseReset]
public sealed class RateLimitingTests
{
    [DatabaseFact]
    public async Task Login_rate_limit_returns_the_unified_problem_after_permit_limit()
    {
        // Separate server with production-equivalent rate-limit policy; other tests use test-only quotas.
        using var factory = VeloraApiFactory.CreateWithProductionRateLimits(typeof(RateLimitingTests));
        using var client = factory.CreateSecureClient();
        var email = $"rate-{Guid.NewGuid():N}@example.com";

        HttpResponseMessage? throttled = null;
        try
        {
            for (var attempt = 0; attempt < 15 && throttled is null; attempt += 1)
            {
                var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
                {
                    Content = JsonContent.Create(new
                    {
                        email,
                        password = "not-the-password",
                        mfaCode = "000000",
                        device = "rate-limit-test",
                    }),
                };

                var response = await client.SendAsync(request);
                if (response.StatusCode == HttpStatusCode.TooManyRequests)
                {
                    throttled = response;
                }
                else
                {
                    response.Dispose();
                }
            }

            Assert.NotNull(throttled);
            Assert.Equal("application/problem+json", throttled!.Content.Headers.ContentType?.MediaType);

            var problem = await throttled.Content.ReadFromJsonAsync<ProblemShape>();
            Assert.NotNull(problem);
            Assert.Equal(429, problem!.Status);
            Assert.Equal("Too Many Requests", problem.Title);
            Assert.Equal("rate_limit.exceeded", problem.Code);
            Assert.False(string.IsNullOrWhiteSpace(problem.TraceId));
            Assert.True(throttled.Headers.TryGetValues("Retry-After", out var retryAfter));
            Assert.False(string.IsNullOrWhiteSpace(retryAfter!.FirstOrDefault()));
        }
        finally
        {
            throttled?.Dispose();
        }
    }

    private sealed record ProblemShape(
        string? Type,
        string? Title,
        int? Status,
        string? Detail,
        string? Instance,
        string? Code,
        string? TraceId);
}
