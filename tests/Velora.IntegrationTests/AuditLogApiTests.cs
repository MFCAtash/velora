using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.Commerce.Domain.Pricing;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// End-to-end audit behavior (ADR-019): a real sign-in appends a security row to the shared
/// <c>infra.audit_events</c>, and the read endpoint is closed to anonymous/customer callers.
/// </summary>
[DatabaseReset]
public sealed class AuditLogApiTests : IAsyncDisposable
{
    private const string Password = "Sup3rSecret!Pass";
    private const string CsrfHeader = "X-CSRF-TOKEN";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(AuditLogApiTests));

    [DatabaseFact]
    public async Task Successful_login_writes_security_audit_row()
    {
        using var client = _factory.CreateSecureClient();
        var email = $"audit-{Guid.NewGuid():N}@example.com";
        var userId = await RegisterAndVerifyAsync(client, email);
        var login = await LoginAsync(client, email);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var row = await db.AuditEntries
            .AsNoTracking()
            .Where(x => x.Category == AuditLogCategories.Security
                && x.Action == "auth.login"
                && x.Outcome == "success")
            .OrderByDescending(x => x.Id)
            .FirstOrDefaultAsync();

        Assert.NotNull(row);
        Assert.Equal(login.UserId, row.ActorUserId);
        Assert.Equal("Identity", row.Module);
        Assert.Equal("User", row.Resource);
        Assert.Equal(64, row.EventHash.Length);
    }

    [DatabaseFact]
    public async Task Domain_change_writes_change_row_in_shared_audit_table()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        var entry = PriceBookEntry.Create(
            vehicleId: "vehicle-audit-integration",
            variant: null,
            basePrice: 1000m,
            marketPrice: null,
            estimatedLandedPrice: null,
            finalPriceUsd: null,
            currency: "USD",
            isEstimated: true,
            sellable: false,
            verified: false,
            verifiedBy: null,
            source: "reference",
            priceUpdatedAt: null,
            costsJson: null,
            fxJson: null,
            clock: scope.ServiceProvider.GetRequiredService<IClock>());

        db.PriceBookEntries.Add(entry);
        await db.SaveChangesAsync();

        var row = await db.AuditEntries
            .AsNoTracking()
            .Where(x => x.Category == AuditLogCategories.Change)
            .OrderByDescending(x => x.Id)
            .FirstOrDefaultAsync();

        Assert.NotNull(row);
        Assert.Equal(nameof(PriceBookEntry), row.Resource);
        Assert.Equal(entry.Id.ToString(), row.ResourceId);
        Assert.Equal("create", row.Action);
        Assert.Equal(64, row.EventHash.Length);
    }

    [DatabaseFact]
    public async Task Audit_endpoint_rejects_anonymous_and_customer_callers()
    {
        using var anonymous = _factory.CreateSecureClient();
        var anonymousResponse = await anonymous.GetAsync("/api/v1/audit/events");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymousResponse.StatusCode);

        using var customer = _factory.CreateSecureClient();
        var email = $"audit-rbac-{Guid.NewGuid():N}@example.com";
        await RegisterAndVerifyAsync(customer, email);
        await LoginAsync(customer, email);

        var response = await customer.GetAsync("/api/v1/audit/events");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static async Task<Guid> RegisterAndVerifyAsync(HttpClient client, string email)
    {
        var csrf = await GetCsrfAsync(client);
        var register = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/register")
        {
            Content = JsonContent.Create(new { email, password = Password }),
        };
        register.Headers.Add(CsrfHeader, csrf);
        var registered = await client.SendAsync(register);
        Assert.Equal(HttpStatusCode.Created, registered.StatusCode);
        var created = await registered.Content.ReadFromJsonAsync<CreatedUser>();
        Assert.NotNull(created);

        var verification = await PostJsonAsync<DevToken>(
            client,
            $"/api/v1/auth/dev/email-verification-token?userId={created!.Id}",
            body: null);
        Assert.False(string.IsNullOrWhiteSpace(verification.Token));

        await PostJsonAsync<object>(client, "/api/v1/auth/email/verify", new { token = verification.Token }, expectNoContent: true);
        return created.Id;
    }

    private static async Task<LoginResult> LoginAsync(HttpClient client, string email) =>
        await PostJsonAsync<LoginResult>(
            client,
            "/api/v1/auth/login",
            new { email, password = Password, mfaCode = (string?)null, device = "integration-test" });

    private static async Task<string> GetCsrfAsync(HttpClient client)
    {
        var payload = await client.GetFromJsonAsync<CsrfToken>("/api/v1/auth/antiforgery");
        Assert.NotNull(payload);
        Assert.Equal(CsrfHeader, payload!.HeaderName);
        return payload.Token;
    }

    private static async Task<T> PostJsonAsync<T>(HttpClient client, string path, object? body, bool expectNoContent = false)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path);
        if (body is not null) request.Content = JsonContent.Create(body);
        request.Headers.Add(CsrfHeader, await GetCsrfAsync(client));

        var response = await client.SendAsync(request);
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode} {response.StatusCode} {await response.Content.ReadAsStringAsync()}");

        if (expectNoContent && response.StatusCode == HttpStatusCode.NoContent)
        {
            return (T)(object)string.Empty;
        }

        var payload = await response.Content.ReadFromJsonAsync<T>();
        Assert.NotNull(payload);
        return payload!;
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    private sealed record CsrfToken(string Token, string HeaderName);
    private sealed record CreatedUser(Guid Id);
    private sealed record DevToken(string Token);
    private sealed record LoginResult(Guid UserId, string Email, bool MfaRequired, string[] Roles);
}
