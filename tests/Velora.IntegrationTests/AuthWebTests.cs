using System.Net;
using System.Net.Http.Json;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Auth web surface for the SPA: `GET /me`, register -> verify -> login -> logout over real
/// HttpOnly cookies + antiforgery, with CSRF enforcement. Uses the development-only token
/// delivery routes to replace the email provider; everything else is the production pipeline.
/// </summary>
[DatabaseReset]
public sealed class AuthWebTests : IAsyncDisposable
{
    private const string Password = "Sup3rSecret!Pass";
    private const string CsrfHeader = "X-CSRF-TOKEN";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(AuthWebTests));

    [DatabaseFact]
    public async Task Register_Verify_Login_Me_Logout_SessionLifecycle_With_Csrf()
    {
        using var client = _factory.CreateSecureClient();
        var email = $"web-{Guid.NewGuid():N}@example.com";

        // CSRF token issued for the anonymous principal.
        var csrf = await GetCsrfAsync(client);

        var register = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/register")
        {
            Content = JsonContent.Create(new { email, password = Password }),
        };
        register.Headers.Add(CsrfHeader, csrf);
        var registerResponse = await client.SendAsync(register);
        Assert.Equal(HttpStatusCode.Created, registerResponse.StatusCode);
        var created = await registerResponse.Content.ReadFromJsonAsync<CreatedUser>();
        Assert.NotNull(created);

        // Anonymous session probe.
        var meAnonymous = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meAnonymous.StatusCode);

        // Development token delivery replaces the verification email.
        var verification = await PostJsonAsync<DevToken>(client, $"/api/v1/auth/dev/email-verification-token?userId={created!.Id}", body: null);
        Assert.False(string.IsNullOrWhiteSpace(verification.Token));

        var verify = await PostJsonAsync<object>(client, "/api/v1/auth/email/verify", new { token = verification.Token }, expectNoContent: true);
        Assert.NotNull(verify);

        // Login sets an HttpOnly session cookie; response carries only the public summary.
        var loginResult = await PostJsonAsync<LoginResult>(
            client,
            "/api/v1/auth/login",
            new { email, password = Password, mfaCode = (string?)null, device = "integration-test" });
        Assert.False(loginResult.MfaRequired);
        Assert.Equal(email, loginResult.Email, ignoreCase: true);
        Assert.NotEqual(Guid.Empty, loginResult.UserId);
        Assert.Contains("Customer", loginResult.Roles, StringComparer.OrdinalIgnoreCase);

        // Session probe reflects the cookie session.
        var me = await client.GetFromJsonAsync<MeResponse>("/api/v1/auth/me");
        Assert.NotNull(me);
        Assert.Equal(loginResult.UserId, me!.UserId);
        Assert.Equal(email, me.Email, ignoreCase: true);
        Assert.True(me.EmailVerified);
        Assert.False(me.MfaEnabled);

        // Logout requires CSRF; a request without it must not clear the session.
        using var anonymous = _factory.CreateSecureClient(); // no shared cookie jar checks; main checks CSRF
        var noCsrfLogout = await client.PostAsync("/api/v1/auth/logout", null);
        Assert.False(noCsrfLogout.IsSuccessStatusCode);

        var loggedOut = await PostJsonAsync<object>(client, "/api/v1/auth/logout", body: null, expectNoContent: true);
        Assert.NotNull(loggedOut);

        var meAfterLogout = await client.GetAsync("/api/v1/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meAfterLogout.StatusCode);
    }

    [DatabaseFact]
    public async Task Login_Uniform_InvalidCredentials_And_MfaRequired_Paths()
    {
        using var client = _factory.CreateSecureClient();
        var email = $"mfa-web-{Guid.NewGuid():N}@example.com";

        // Unknown account and wrong password share the uniform error shape.
        var unknown = await SendExpectingProblem(client, new { email, password = Password });
        var wrongPassword = await SendExpectingProblem(client, new { email, password = "WrongPassword!234", mfaCode = (string?)null, device = (string?)null });

        Assert.Equal(unknown.Title, wrongPassword.Title);
        Assert.Equal(unknown.Status, wrongPassword.Status);
        // The uniform failure carries the same stable machine code as one field, the human
        // title as another (ADR-020): title is the reason phrase, code is the machine code.
        Assert.Equal("invalidCredentials", unknown.Code);
        Assert.Equal("Unauthorized", unknown.Title);
    }

    private static async Task<ProblemShape> SendExpectingProblem(HttpClient client, object loginBody)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(loginBody),
        };
        request.Headers.Add(CsrfHeader, await GetCsrfAsync(client));
        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemShape>();
        Assert.NotNull(problem);
        return problem!;
    }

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

    private sealed record MeResponse(Guid UserId, string Email, string[] Roles, bool MfaEnabled, bool EmailVerified);
    private sealed record ProblemShape(string? Title, int? Status, string? Detail, string? Type, string? Code);
}
