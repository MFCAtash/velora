using System.Net;
using System.Net.Http.Json;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>Production rate-limit policy remains active; tests only run it in an isolated test server.</summary>
[DatabaseReset]
public sealed class RateLimitingTests
{
    [DatabaseFact]
    public async Task Login_rate_limit_returns_too_many_requests_after_permit_limit()
    {
        // Separate server with production-equivalent rate-limit policy; other tests use test-only quotas.
        using var factory = VeloraApiFactory.CreateWithProductionRateLimits(typeof(RateLimitingTests));
        using var client = factory.CreateSecureClient();
        var email = $"rate-{Guid.NewGuid():N}@example.com";

        var responses = new List<HttpResponseMessage>();
        try
        {
            for (var attempt = 0; attempt < 15; attempt += 1)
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
                responses.Add(await client.SendAsync(request));
            }

            Assert.True(
                responses.Any(response => response.StatusCode == HttpStatusCode.TooManyRequests),
                string.Join(", ", responses.Select(response => (int)response.StatusCode + ":" + response.StatusCode)));
        }
        finally
        {
            foreach (var response in responses) response.Dispose();
        }
    }
}
