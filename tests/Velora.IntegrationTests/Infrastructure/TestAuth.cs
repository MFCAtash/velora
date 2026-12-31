using System.Buffers.Binary;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Velora.Identity.Application;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// Signs in a real user through the production cookie + antiforgery + MFA pipeline. The user is
/// created through <see cref="IIdentityService"/> (no test-only endpoints), then logged in over
/// HTTPS against the TestServer so the Secure cookies and the CSRF token are actually exercised.
/// </summary>
public sealed class TestAuth : IAsyncDisposable
{
    private const string Password = "Sup3rSecret!Pass";
    public const string DefaultPassword = Password;
    private const string BaseAddress = "https://localhost";
    private const string CsrfHeader = "X-CSRF-TOKEN";
    private const string IdempotencyHeader = "Idempotency-Key";

    private readonly string _totpSecret;

    private TestAuth(HttpClient client, Guid userId, string email, string totpSecret)
    {
        Client = client;
        UserId = userId;
        Email = email;
        _totpSecret = totpSecret;
    }

    public HttpClient Client { get; }

    public Guid UserId { get; }

    public string Email { get; }

    /// <summary>Current TOTP code for the signed-in test user (used by step-up tests).</summary>
    public string MfaCode() => Totp.Generate(_totpSecret, DateTimeOffset.UtcNow);

    public static Task<TestAuth> SignInAsync(VeloraApiFactory factory, params string[] roles) =>
        SignInWithEmailAsync(factory, $"user-{Guid.NewGuid():N}@example.com", roles);

    /// <summary>Signs in a user with a caller-chosen email (used by scoping/wildcard tests).</summary>
    public static async Task<TestAuth> SignInWithEmailAsync(VeloraApiFactory factory, string email, params string[] roles)
    {
        Guid userId;
        string totpSecret;

        using (var scope = factory.Services.CreateScope())
        {
            var identity = scope.ServiceProvider.GetRequiredService<IIdentityService>();

            var registered = await identity.RegisterAsync(new RegisterUser(email, Password));
            Assert.True(registered.IsSuccess, registered.Error?.Message);
            userId = registered.Value;

            var token = await identity.CreateEmailVerificationTokenAsync(userId);
            Assert.True(token.IsSuccess, token.Error?.Message);
            var verified = await identity.VerifyEmailAsync(token.Value);
            Assert.True(verified.IsSuccess, verified.Error?.Message);

            foreach (var role in roles)
            {
                var assigned = await identity.AssignRoleAsync(userId, role);
                Assert.True(assigned.IsSuccess, assigned.Error?.Message);
            }

            var enrollment = await identity.EnrollTotpAsync(userId);
            Assert.True(enrollment.IsSuccess, enrollment.Error?.Message);
            totpSecret = enrollment.Value.Base32Secret;
            // Enrollment is pending until the user proves possession of a valid TOTP code.
            var activation = await identity.VerifyAndActivateMfaAsync(userId, Totp.Generate(totpSecret, DateTimeOffset.UtcNow));
            Assert.True(activation.IsSuccess, activation.Error?.Message);
        }

        var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri(BaseAddress),
            AllowAutoRedirect = false,
            HandleCookies = true,
        });

        var auth = new TestAuth(client, userId, email, totpSecret);
        var csrf = await auth.RefreshCsrfAsync();

        var login = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(new
            {
                email,
                password = Password,
                mfaCode = Totp.Generate(totpSecret, DateTimeOffset.UtcNow),
                device = "integration-test",
            }),
        };
        login.Headers.Add(CsrfHeader, csrf);

        var response = await client.SendAsync(login);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        // The pre-login token is bound to the anonymous principal; fetch one for the signed-in user.
        await auth.RefreshCsrfAsync();
        return auth;
    }

    public async Task<string> RefreshCsrfAsync()
    {
        var response = await Client.GetAsync("/api/v1/auth/antiforgery");
        response.EnsureSuccessStatusCode();
        var payload = await response.Content.ReadFromJsonAsync<CsrfToken>();
        Assert.NotNull(payload);
        Assert.Equal(CsrfHeader, payload!.HeaderName);
        return payload.Token;
    }

    public async Task<HttpResponseMessage> PostJsonAsync<T>(string path, T body)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, await RefreshCsrfAsync());
        request.Headers.Add(IdempotencyHeader, Guid.NewGuid().ToString("N"));
        return await Client.SendAsync(request);
    }

    /// <summary>Posts JSON with a conditional <c>If-Match</c> header (optimistic concurrency).</summary>
    public async Task<HttpResponseMessage> PostJsonAsync<T>(string path, T body, string? ifMatch)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, await RefreshCsrfAsync());
        request.Headers.Add(IdempotencyHeader, Guid.NewGuid().ToString("N"));
        if (ifMatch is not null)
        {
            request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        }

        return await Client.SendAsync(request);
    }

    public async Task<HttpResponseMessage> PutJsonAsync<T>(string path, T body, string? ifMatch = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Put, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, await RefreshCsrfAsync());
        request.Headers.Add(IdempotencyHeader, Guid.NewGuid().ToString("N"));
        if (ifMatch is not null)
        {
            request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        }

        return await Client.SendAsync(request);
    }

    public async Task<HttpResponseMessage> DeleteAsync(string path)
    {
        var request = new HttpRequestMessage(HttpMethod.Delete, path);
        request.Headers.Add(CsrfHeader, await RefreshCsrfAsync());
        request.Headers.Add(IdempotencyHeader, Guid.NewGuid().ToString("N"));
        return await Client.SendAsync(request);
    }

    /// <summary>Posts a single multipart file field with CSRF and idempotency headers.</summary>
    public async Task<HttpResponseMessage> PostFileAsync(
        string path,
        string fieldName,
        string fileName,
        string contentType,
        byte[] bytes)
    {
        var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        content.Add(fileContent, fieldName, fileName);

        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = content,
        };
        request.Headers.Add(CsrfHeader, await RefreshCsrfAsync());
        request.Headers.Add(IdempotencyHeader, Guid.NewGuid().ToString("N"));
        return await Client.SendAsync(request);
    }

    public ValueTask DisposeAsync()
    {
        Client.Dispose();
        return ValueTask.CompletedTask;
    }

    private sealed record CsrfToken(string Token, string HeaderName);

    /// <summary>RFC 6238 TOTP matching <c>TotpService</c> (SHA-256, 30s, 6 digits).</summary>
    private static class Totp
    {
        private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        private const int StepSeconds = 30;
        private const int Digits = 6;

        public static string Generate(string base32Secret, DateTimeOffset now)
        {
            var secret = Decode(base32Secret);
            var counter = now.ToUnixTimeSeconds() / StepSeconds;
            var counterBytes = new byte[8];
            BinaryPrimitives.WriteInt64BigEndian(counterBytes, counter);
            var hash = HMACSHA256.HashData(secret, counterBytes);
            var offset = hash[^1] & 0x0F;
            var binary = BinaryPrimitives.ReadInt32BigEndian(hash.AsSpan(offset, 4)) & 0x7FFFFFFF;
            var otp = binary % (int)Math.Pow(10, Digits);
            return otp.ToString("D" + Digits, System.Globalization.CultureInfo.InvariantCulture);
        }

        private static byte[] Decode(string input)
        {
            input = input.Trim().TrimEnd('=').ToUpperInvariant();
            var output = new List<byte>();
            int bits = 0, value = 0;
            foreach (var c in input)
            {
                var index = Alphabet.IndexOf(c);
                if (index < 0) continue;
                value = (value << 5) | index;
                bits += 5;
                if (bits >= 8)
                {
                    output.Add((byte)((value >> (bits - 8)) & 0xFF));
                    bits -= 8;
                }
            }

            return output.ToArray();
        }
    }
}
