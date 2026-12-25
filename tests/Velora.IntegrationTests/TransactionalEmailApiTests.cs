using System.Diagnostics.Metrics;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Email slice (registration verification + forgot-password reset): the API must queue the
/// out-of-band email (never echo a token to the browser), the unsafe userId token route must be
/// gone, and unknown addresses must stay uniform.
/// </summary>
[DatabaseReset]
public sealed class TransactionalEmailApiTests : IAsyncDisposable
{
    private const string Password = "Sup3rSecret!Pass";
    private const string CsrfHeader = "X-CSRF-TOKEN";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(TransactionalEmailApiTests));

    [DatabaseFact]
    public async Task Register_queues_verification_email_in_outbox()
    {
        using var client = _factory.CreateSecureClient();
        var email = $"email-{Guid.NewGuid():N}@example.com";
        var csrf = await GetCsrfAsync(client);

        var response = await PostJsonAsync(client, "/api/v1/auth/register",
            new { email, password = Password }, csrf, expectSuccess: true);
        var created = await response.Content.ReadFromJsonAsync<CreatedEmail>();
        Assert.NotNull(created);
        Assert.True(created!.VerificationEmailQueued);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var row = db.EmailOutbox.Single(x => x.ToEmail == email);
        Assert.False(string.IsNullOrWhiteSpace(row.ProtectedBody));
        Assert.Null(row.SentAt); // queued, not yet delivered (delivery disabled in tests)
    }

    [DatabaseFact]
    public async Task ForgotPassword_queues_reset_email_and_resend_is_uniform()
    {
        using var client = _factory.CreateSecureClient();
        var email = $"reset-{Guid.NewGuid():N}@example.com";
        var csrf = await GetCsrfAsync(client);

        // Register first: the account exists, so forgot-password queues a reset email.
        var register = await PostJsonAsync(client, "/api/v1/auth/register",
            new { email, password = Password }, csrf, expectSuccess: true);
        var created = await register.Content.ReadFromJsonAsync<CreatedEmail>();
        Assert.NotNull(created);
        Assert.True(created!.VerificationEmailQueued);

        // Unknown address is indistinguishable from a queued reset.
        var unknown = await PostJsonAsync(client, "/api/v1/auth/forgot-password",
            new { email = "unknown@example.com" }, csrf, expectSuccess: true);
        var unknownBody = await unknown.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ok", unknownBody.GetProperty("status").GetString());

        // Known account: the reset email is queued.
        var forgot = await PostJsonAsync(client, "/api/v1/auth/forgot-password",
            new { email }, csrf, expectSuccess: true);
        var forgotBody = await forgot.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ok", forgotBody.GetProperty("status").GetString());

        // Uniform resend endpoint (no enumeration): unknown address still looks queued.
        var resendUnknown = await PostJsonAsync(client, "/api/v1/auth/email/resend",
            new { email = "unknown@example.com" }, csrf, expectSuccess: true);
        Assert.Equal("ok", (await resendUnknown.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("status").GetString());

        // Known unverified account: resend queues another verification email.
        var resend = await PostJsonAsync(client, "/api/v1/auth/email/resend",
            new { email }, csrf, expectSuccess: true);
        var resendBody = await resend.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("ok", resendBody.GetProperty("status").GetString());

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var rows = db.EmailOutbox.Where(x => x.ToEmail == email).ToList();
        Assert.Equal(3, rows.Count); // register verification + reset + resend verification
        Assert.Equal(2, rows.Count(x => x.Subject.Contains("Verify", StringComparison.Ordinal)));
        Assert.Single(rows, x => x.Subject.Contains("Reset", StringComparison.Ordinal));
    }

    [DatabaseFact]
    public async Task Processor_and_health_check_expose_email_outbox_metrics()
    {
        using var client = _factory.CreateSecureClient();
        var csrf = await GetCsrfAsync(client);

        var firstEmail = $"metrics-sent-{Guid.NewGuid():N}@example.com";
        var first = await PostJsonAsync(client, "/api/v1/auth/register",
            new { email = firstEmail, password = Password }, csrf, expectSuccess: true);
        Assert.True(first.IsSuccessStatusCode);

        using var listener = new MeterListener();
        var counters = new Dictionary<string, long>(StringComparer.Ordinal);
        var gauges = new Dictionary<string, double>(StringComparer.Ordinal);
        listener.InstrumentPublished = (instrument, meterListener) =>
        {
            if (instrument.Meter.Name == VeloraDiagnostics.Name
                && instrument.Name.StartsWith("velora.email.outbox.", StringComparison.Ordinal))
            {
                meterListener.EnableMeasurementEvents(instrument);
            }
        };
        listener.SetMeasurementEventCallback<long>((instrument, measurement, _, _) =>
            counters[instrument.Name] = counters.GetValueOrDefault(instrument.Name) + measurement);
        listener.SetMeasurementEventCallback<int>((instrument, measurement, _, _) =>
            gauges[instrument.Name] = measurement);
        listener.SetMeasurementEventCallback<double>((instrument, measurement, _, _) =>
            gauges[instrument.Name] = measurement);
        listener.Start();

        EmailOutboxProcessResult result;
        using (var scope = _factory.Services.CreateScope())
        {
            var processor = scope.ServiceProvider.GetRequiredService<EmailOutboxProcessor>();
            result = await processor.ProcessBatchAsync();
        }

        Assert.Equal(1, result.Claimed);
        Assert.Equal(1, result.Sent);
        Assert.Equal(1L, counters.GetValueOrDefault("velora.email.outbox.sent"));
        Assert.Equal(0L, counters.GetValueOrDefault("velora.email.outbox.failed"));
        Assert.Equal(0L, counters.GetValueOrDefault("velora.email.outbox.dead_lettered"));
        Assert.Equal(0L, counters.GetValueOrDefault("velora.email.outbox.not_configured"));

        // Queue one more row and leave it pending, then run the readiness check so the gauges
        // publish a real backlog snapshot instead of zeroes.
        var pendingEmail = $"metrics-pending-{Guid.NewGuid():N}@example.com";
        var second = await PostJsonAsync(client, "/api/v1/auth/register",
            new { email = pendingEmail, password = Password }, csrf, expectSuccess: true);
        Assert.True(second.IsSuccessStatusCode);

        HealthCheckResult health;
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();
            var options = scope.ServiceProvider.GetRequiredService<IOptions<EmailOptions>>();
            var check = new EmailOutboxHealthCheck(db, clock, options);
            health = await check.CheckHealthAsync(new HealthCheckContext());
        }

        Assert.Equal(HealthStatus.Healthy, health.Status);
        listener.RecordObservableInstruments();

        Assert.Equal(1d, gauges["velora.email.outbox.pending"]);
        Assert.Equal(0d, gauges["velora.email.outbox.dead_lettered"]);
        var age = gauges["velora.email.outbox.oldest_pending_age"];
        Assert.InRange(age, 0d, 60d);
    }

    [DatabaseFact]
    public async Task Unsafe_userId_verify_token_route_is_removed()
    {
        using var client = _factory.CreateSecureClient();
        var response = await client.PostAsync("/api/v1/auth/email/verify-token?userId=00000000-0000-0000-0000-000000000000", null);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    private static async Task<string> GetCsrfAsync(HttpClient client)
    {
        var payload = await client.GetFromJsonAsync<CsrfToken>("/api/v1/auth/antiforgery");
        Assert.NotNull(payload);
        return payload!.Token;
    }

    private static async Task<HttpResponseMessage> PostJsonAsync(
        HttpClient client, string path, object body, string csrf, bool expectSuccess = false)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, csrf);
        var response = await client.SendAsync(request);
        if (expectSuccess)
        {
            Assert.True(response.IsSuccessStatusCode,
                $"{(int)response.StatusCode} {response.StatusCode} {await response.Content.ReadAsStringAsync()}");
        }
        return response;
    }

    private sealed record CsrfToken(string Token, string HeaderName);

    private sealed record CreatedEmail(Guid Id, bool VerificationEmailQueued);
}
