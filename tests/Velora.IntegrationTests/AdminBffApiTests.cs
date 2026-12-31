using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Api.Security;
using Velora.Identity.Application;
using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Wave 1.4 HTTP contract for the Admin BFF host: real cookie authentication + antiforgery
/// validation middleware + Admin/MFA/step-up policies + RoleAssignment audit, exercised against
/// PostgreSQL. Covers anonymous 401, missing CSRF 400, non-admin and stale step-up 403, invalid
/// role 400, missing user 404, and success 204 with persisted role + audit.
/// </summary>
[DatabaseReset]
public sealed class AdminBffApiTests : IAsyncDisposable
{
    private const string Password = "Sup3rSecret!Pass";
    private readonly AdminBffFactory _factory = new(typeof(AdminBffApiTests));

    [DatabaseFact]
    public async Task Role_assignment_requires_csrf_and_persists_valid_role_with_audit()
    {
        var adminEmail = $"admin-{Guid.NewGuid():N}@example.com";
        var adminId = await RegisterVerifiedUserAsync(adminEmail);
        var targetId = await RegisterUserAsync($"target-{Guid.NewGuid():N}@example.com");
        var rolesPath = $"/admin/users/{targetId}/roles";

        // Anonymous POST is rejected by the authorization policy before any handler runs.
        using (var anonymous = _factory.CreateAdminClient())
        {
            var denied = await anonymous.PostAsJsonAsync(rolesPath, new { role = Roles.Support });
            Assert.Equal(HttpStatusCode.Unauthorized, denied.StatusCode);
            var tokenDenied = await anonymous.GetAsync("/admin/antiforgery");
            Assert.Equal(HttpStatusCode.Unauthorized, tokenDenied.StatusCode);
        }

        using var client = _factory.CreateAdminClient();
        var adminAuth = await CreateAuthSessionAsync(client, adminId, adminEmail, Roles.Admin, DateTimeOffset.UtcNow);

        // A valid admin cookie without X-CSRF-TOKEN is rejected by the shared antiforgery middleware.
        var noCsrf = await client.SendAsync(BuildPost(rolesPath, new { role = Roles.Support }, adminAuth.AuthCookie, csrf: null));
        Assert.Equal(HttpStatusCode.BadRequest, noCsrf.StatusCode);
        Assert.Equal("antiforgery.invalid", await ReadProblemCodeAsync(noCsrf));

        // With CSRF: unknown roles are 400 role.invalid and never persisted.
        var invalid = await PostRoleAsync(client, rolesPath, adminAuth, "SuperUser");
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Equal("role.invalid", await ReadProblemCodeAsync(invalid));
        Assert.Equal([Roles.Customer], await ReadRolesAsync(targetId));

        // Unknown user is 404 user.notFound (no existence leak beyond an explicit admin check).
        var missing = await client.SendAsync(BuildPost(
            $"/admin/users/{Guid.NewGuid()}/roles",
            new { role = Roles.Support },
            adminAuth.AuthCookie,
            adminAuth.CsrfToken));
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
        Assert.Equal("user.notFound", await ReadProblemCodeAsync(missing));

        // A canonicalized valid role returns 204, is persisted, and is audited with the real actor.
        var assigned = await PostRoleAsync(client, rolesPath, adminAuth, " finance ");
        Assert.Equal(HttpStatusCode.NoContent, assigned.StatusCode);
        var assignedRoles = await ReadRolesAsync(targetId);
        Assert.Contains(Roles.Customer, assignedRoles);
        Assert.Contains(Roles.Finance, assignedRoles);
        Assert.DoesNotContain("finance", assignedRoles);

        using var scope = _factory.Services.CreateScope();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(
            Module: "Identity",
            ActorUserId: adminId,
            Action: RoleAssignment.Action,
            Resource: "User",
            PageSize: 100));
        var forTarget = events.Items.Where(e => e.ResourceId == targetId.ToString()).ToList();
        Assert.Contains(forTarget, e => e.Outcome == "success");
        Assert.Contains(forTarget, e => e.Outcome == "failure");
        Assert.All(forTarget, e => Assert.False(string.IsNullOrWhiteSpace(e.CorrelationId)));
    }

    [DatabaseFact]
    public async Task Role_assignment_rejects_non_admin_missing_mfa_and_stale_step_up()
    {
        var targetId = await RegisterUserAsync($"target-{Guid.NewGuid():N}@example.com");
        var rolesPath = $"/admin/users/{targetId}/roles";
        using var client = _factory.CreateAdminClient();

        // Authenticated non-admin with MFA + fresh step-up + valid CSRF is still forbidden.
        var customerEmail = $"customer-{Guid.NewGuid():N}@example.com";
        var customerAuth = await CreateAuthSessionAsync(
            client,
            await RegisterVerifiedUserAsync(customerEmail),
            customerEmail,
            Roles.Customer,
            DateTimeOffset.UtcNow);
        var customer = await PostRoleAsync(client, rolesPath, customerAuth, Roles.Support);
        Assert.Equal(HttpStatusCode.Forbidden, customer.StatusCode);

        // Admin cookie lacking amr=mfa is forbidden (policy requires MFA).
        var noMfaEmail = $"nomfa-{Guid.NewGuid():N}@example.com";
        var noMfaAuth = await CreateAuthSessionAsync(
            client,
            await RegisterVerifiedUserAsync(noMfaEmail),
            noMfaEmail,
            Roles.Admin,
            DateTimeOffset.UtcNow,
            includeMfa: false);
        var noMfa = await PostRoleAsync(client, rolesPath, noMfaAuth, Roles.Support);
        Assert.Equal(HttpStatusCode.Forbidden, noMfa.StatusCode);

        // Admin with amr=mfa but a step_up_at older than the 15-minute window is forbidden.
        var staleEmail = $"stale-{Guid.NewGuid():N}@example.com";
        var staleAuth = await CreateAuthSessionAsync(
            client,
            await RegisterVerifiedUserAsync(staleEmail),
            staleEmail,
            Roles.Admin,
            DateTimeOffset.UtcNow.AddMinutes(-16));
        var stale = await PostRoleAsync(client, rolesPath, staleAuth, Roles.Support);
        Assert.Equal(HttpStatusCode.Forbidden, stale.StatusCode);

        // None of the denied attempts changed the target's roles (default Customer only).
        Assert.Equal([Roles.Customer], await ReadRolesAsync(targetId));
    }

    private async Task<Guid> RegisterUserAsync(string email)
    {
        using var scope = _factory.Services.CreateScope();
        var identity = scope.ServiceProvider.GetRequiredService<IIdentityService>();
        var registered = await identity.RegisterAsync(new RegisterUser(email, Password));
        Assert.True(registered.IsSuccess, registered.Error?.Message);
        return registered.Value;
    }

    /// <summary>Registers and verifies a user so the session revalidation gate accepts the cookie.</summary>
    private async Task<Guid> RegisterVerifiedUserAsync(string email)
    {
        using var scope = _factory.Services.CreateScope();
        var identity = scope.ServiceProvider.GetRequiredService<IIdentityService>();
        var registered = await identity.RegisterAsync(new RegisterUser(email, Password));
        Assert.True(registered.IsSuccess, registered.Error?.Message);
        var token = await identity.CreateEmailVerificationTokenAsync(registered.Value);
        Assert.True(token.IsSuccess, token.Error?.Message);
        var verified = await identity.VerifyEmailAsync(token.Value);
        Assert.True(verified.IsSuccess, verified.Error?.Message);
        return registered.Value;
    }

    private async Task<IReadOnlyList<string>> ReadRolesAsync(Guid userId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var user = await db.Users.AsNoTracking().SingleAsync(u => u.Id == userId);
        return user.Roles.ToArray();
    }

    /// <summary>
    /// Mints a cookie with the AdminBff host's real DataProtection ticket format, then fetches a
    /// principal-bound antiforgery token through GET /admin/antiforgery (HTTPS).
    /// </summary>
    private async Task<AuthSession> CreateAuthSessionAsync(
        HttpClient client,
        Guid userId,
        string email,
        string role,
        DateTimeOffset stepUpAt,
        bool includeMfa = true)
    {
        var cookieOptions = _factory.Services
            .GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>()
            .Get(CookieAuthenticationDefaults.AuthenticationScheme);

        // The cookie handler revalidates the server-side session on every authenticated request,
        // so the test principal must reference a real session row for a real verified user.
        Guid sessionId;
        using (var scope = _factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<IUserRepository>();
            var sessions = scope.ServiceProvider.GetRequiredService<ISessionStore>();
            var clock = scope.ServiceProvider.GetRequiredService<IClock>();
            var user = await users.GetByIdAsync(userId);
            Assert.NotNull(user);
            var now = clock.UtcNow;
            var session = Session.Create(
                Guid.NewGuid(),
                userId,
                Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                user!.SecurityStamp ?? string.Empty,
                now,
                TimeSpan.FromMinutes(30),
                TimeSpan.FromDays(14),
                "admin-bff-test");
            await sessions.AddAsync(session);
            sessionId = session.Id;
        }

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(SecurityClaims.SessionId, sessionId.ToString()),
            new(ClaimTypes.Name, email),
            new(ClaimTypes.Email, email),
            new(ClaimTypes.Role, role),
            new(SecurityClaims.StepUpAt, SecurityClaims.StepUpAtValue(stepUpAt)),
        };
        if (includeMfa)
        {
            claims.Add(new Claim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        }

        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, "velora", ClaimTypes.Name, ClaimTypes.Role));
        var ticket = new AuthenticationTicket(
            principal,
            new AuthenticationProperties
            {
                IssuedUtc = DateTimeOffset.UtcNow,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(1),
            },
            CookieAuthenticationDefaults.AuthenticationScheme);
        var authCookie = $"velora.auth={cookieOptions.TicketDataFormat.Protect(ticket)}";

        var tokenRequest = new HttpRequestMessage(HttpMethod.Get, "/admin/antiforgery");
        tokenRequest.Headers.Add("Cookie", authCookie);
        var tokenResponse = await client.SendAsync(tokenRequest);
        Assert.Equal(HttpStatusCode.OK, tokenResponse.StatusCode);

        var csrfCookie = ReadCookieHeader(tokenResponse, "velora.csrf");
        Assert.NotNull(csrfCookie);
        var payload = await tokenResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("X-CSRF-TOKEN", payload.GetProperty("headerName").GetString());
        var token = payload.GetProperty("token").GetString();
        Assert.False(string.IsNullOrWhiteSpace(token));

        return new AuthSession($"{authCookie}; {csrfCookie}", token!);
    }

    private static string? ReadCookieHeader(HttpResponseMessage response, string name)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var values)) return null;
        foreach (var value in values)
        {
            var pair = value.Split(';', 2)[0];
            var index = pair.IndexOf('=');
            if (index > 0 && pair[..index].Equals(name, StringComparison.Ordinal))
            {
                return pair;
            }
        }

        return null;
    }

    private static HttpRequestMessage BuildPost(string path, object body, string cookieHeader, string? csrf)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("Cookie", cookieHeader);
        if (csrf is not null)
        {
            request.Headers.Add("X-CSRF-TOKEN", csrf);
        }

        return request;
    }

    private static Task<HttpResponseMessage> PostRoleAsync(
        HttpClient client,
        string path,
        AuthSession session,
        string role) =>
        client.SendAsync(BuildPost(path, new { role }, session.AuthCookie, session.CsrfToken));

    private static async Task<string?> ReadProblemCodeAsync(HttpResponseMessage response)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.TryGetProperty("code", out var code) ? code.GetString() : null;
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    private sealed record AuthSession(string AuthCookie, string CsrfToken);
}
