using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace Velora.IntegrationTests;

/// <summary>
/// End-to-end host-filter wiring in a production-like configuration: ALB health probes arrive
/// with the target IP as Host and must pass, while every other path still enforces the
/// HostAllowlist:AllowedHosts allowlist.
/// No database is used; the app under test never queries it during startup outside Development.
/// </summary>
public sealed class HostAllowlistPipelineTests : IAsyncDisposable
{
    private const string AllowedHost = "velora.example";
    private const string TargetIpHost = "10.0.1.25:8080";

    private readonly WebApplicationFactory<Program> _factory;

    public HostAllowlistPipelineTests()
    {
        var connectionString = "Host=127.0.0.1;Port=5432;Database=velora_test_host;Username=velora;Password=not_the_dev_password";
        var keyRing = Path.Combine(Path.GetTempPath(), "velora-dp-tests", nameof(HostAllowlistPipelineTests));
        // StartupConfigurationGuard runs inside Program before WebApplicationFactory's
        // app-configuration callbacks are visible, so every guard-relevant value is supplied
        // as a host setting too (and added to app configuration for the modules).
        var guardSettings = new Dictionary<string, string?>
        {
            ["ConnectionStrings:Catalog"] = connectionString,
            ["Cors:AllowedOrigins:0"] = "https://velora.example",
            ["HostAllowlist:AllowedHosts"] = AllowedHost,
            ["Otel:Enabled"] = "false",
            ["Email:Smtp:Host"] = "smtp.example.com",
            ["Email:Smtp:Port"] = "587",
            ["Email:Smtp:UseStartTls"] = "true",
            ["Email:Smtp:UserName"] = "velora",
            ["Email:Smtp:Password"] = "not-a-real-secret",
            ["Email:FromAddress"] = "no-reply@velora.example",
            ["Email:PublicBaseUrl"] = "https://velora.example",
            ["DataProtection:KeysPath"] = keyRing,
            ["DataProtection:ApplicationName"] = "Velora-HostAllowlist-Test",
            // ADR-028: production-like hosts must use the S3 media backend, not local storage.
            ["Media:Provider"] = "S3",
            ["Media:S3:Bucket"] = "velora-hostallowlist-media",
            ["Media:S3:Region"] = "eu-central-1",
            ["Media:S3:PublicBaseUrl"] = "https://media.velora.example",
            ["Cart:Provider"] = "Redis",
            ["Cart:Redis:ConnectionString"] = "redis.example.com:6379,ssl=true,abortConnect=false",
            // Production refuses the demo payment provider at startup (ADR-007); configure a
            // syntactically valid non-demo provider. No checkout call is made by these tests.
            ["Payments:Provider"] = "stripe",
            ["Payments:WebhookSecret"] = "hostallowlist-test-webhook-secret-0001",
            ["Payments:StripeSecretKey"] = "sk_test_hostallowlist_only",
            ["Payments:StripeBaseUrl"] = "https://api.stripe.com",
            ["Payments:CheckoutReturnBaseUrl"] = "https://velora.example",
        };

        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            foreach (var setting in guardSettings)
            {
                builder.UseSetting(setting.Key, setting.Value);
            }

            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>(guardSettings)
                {
                    ["ConnectionStrings:Commerce"] = connectionString,
                    ["ConnectionStrings:Inventory"] = connectionString,
                    ["ConnectionStrings:Identity"] = connectionString,
                    ["Outbox:Enabled"] = "false",
                    ["Email:Delivery:Enabled"] = "false",
                }));
        });
    }

    [Fact]
    public async Task Health_probe_with_target_ip_host_is_allowed()
    {
        using var client = _factory.CreateClient();

        using var response = await SendAsync(client, HttpMethod.Get, "/health/live", TargetIpHost);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Health_prefix_does_not_exempt_other_paths()
    {
        using var client = _factory.CreateClient();

        using var response = await SendAsync(client, HttpMethod.Get, "/healthz", TargetIpHost);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Allowlisted_host_reaches_the_app()
    {
        using var client = _factory.CreateClient();

        using var response = await SendAsync(client, HttpMethod.Get, "/", AllowedHost);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_host_is_rejected_as_a_problem_response()
    {
        using var client = _factory.CreateClient();

        using var response = await SendAsync(client, HttpMethod.Get, "/", "attacker.example");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    private static async Task<HttpResponseMessage> SendAsync(
        HttpClient client,
        HttpMethod method,
        string path,
        string host)
    {
        using var request = new HttpRequestMessage(method, path);
        request.Headers.Host = host;
        return await client.SendAsync(request);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
