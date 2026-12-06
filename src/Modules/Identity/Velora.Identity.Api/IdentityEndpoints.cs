using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Domain;
using Velora.Identity.Api.Security;
using Velora.Identity.Application;

namespace Velora.Identity.Api;

public static class IdentityEndpoints
{
    /// <summary>
    /// Phase-2 endpoints (§38 + §34.4). HttpOnly+Secure+SameSite cookies + antiforgery + admin BFF + MFA at host.
    /// Uniform errors; no PII; RFC9457; `Idempotency-Key`. (Cookie issuance shown; production uses `CookieAuthentication`.)
    /// </summary>
    public static IEndpointRouteBuilder MapIdentityEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/auth")
            .WithTags("Identity")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on all unsafe verbs

        // CSRF token issuance; then `X-CSRF-TOKEN` header required on all unsafe verbs.
        group.MapGet("/antiforgery", (IAntiforgery antiforgery, Microsoft.AspNetCore.Http.HttpContext ctx) =>
        {
            var tokens = antiforgery.GetAndStoreTokens(ctx);
            return Results.Ok(new { token = tokens.RequestToken, headerName = tokens.HeaderName });
        }).WithName("GetAntiforgeryToken");

        group.MapPost("/register", async (RegisterUserRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            var result = await svc.RegisterAsync(new RegisterUser(req.Email, req.Password), ct);
            return result.IsSuccess ? Results.Created($"/api/v1/users/{result.Value}", new { id = result.Value }) : Problem(result.Error);
        });

        group.MapPost("/email/verify-token", async (Guid userId, IIdentityService svc, CancellationToken ct) =>
        {
            var r = await svc.CreateEmailVerificationTokenAsync(userId, ct);
            return r.IsSuccess ? Results.Ok(new { delivered = true }) : Problem(r.Error); // token delivered out-of-band, not returned
        });

        group.MapPost("/email/verify", async (TokenRequest req, IIdentityService svc, CancellationToken ct) =>
            ResultsFrom(await svc.VerifyEmailAsync(req.Token, ct)));

        group.MapPost("/login", async (LoginRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            var r = await svc.LoginAsync(req.Email, req.Password, req.MfaCode, req.Device, ct);
            if (r.IsSuccess && !r.Value.MfaRequired)
            {
                var claims = new List<Claim>
                {
                    new(ClaimTypes.NameIdentifier, r.Value.UserId.ToString()),
                    // Antiforgery binds the request token to the principal name; without this the
                    // token issued after sign-in would still be validated as anonymous.
                    new(ClaimTypes.Name, r.Value.Email),
                    new(ClaimTypes.Email, r.Value.Email),
                    new(SecurityClaims.Amr, SecurityClaims.AmrMfa)
                };
                claims.AddRange(r.Value.Roles.Select(role => new Claim(ClaimTypes.Role, role)));
                var identity = new ClaimsIdentity(claims, "velora", ClaimTypes.Name, ClaimTypes.Role);
                // Sign in with the default cookie scheme (its cookie is named `velora.auth`).
                return Results.SignIn(new ClaimsPrincipal(identity), null);
            }

            // No cookie on failed auth or when MFA is still required.
            return r.IsSuccess ? Results.Ok(r.Value) : Problem(r.Error);
        })
        .RequireRateLimiting("login");

        group.MapPost("/logout", async (Guid sessionId, IIdentityService svc, CancellationToken ct) => ResultsFrom(await svc.LogoutAsync(sessionId, ct)));
        group.MapPost("/logout-all", async (Guid userId, IIdentityService svc, CancellationToken ct) => ResultsFrom(await svc.LogoutAllAsync(userId, ct)));
        group.MapPost("/refresh", async (TokenRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            var r = await svc.RefreshAsync(req.Token, ct);
            return r.IsSuccess ? Results.Ok(r.Value) : Problem(r.Error);
        });

        group.MapPost("/forgot-password", async (EmailRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            await svc.ForgotPasswordAsync(req.Email, ct); // uniform
            return Results.Ok(new { status = "ok" });
        })
        .RequireRateLimiting("password");

        group.MapPost("/reset-password", async (ResetPasswordRequest req, IIdentityService svc, CancellationToken ct) =>
            ResultsFrom(await svc.ResetPasswordAsync(req.Token, req.NewPassword, ct)))
        .RequireRateLimiting("password");

        group.MapPost("/mfa/totp/enroll", async (Guid userId, IIdentityService svc, CancellationToken ct) =>
        {
            var r = await svc.EnrollTotpAsync(userId, ct);
            return r.IsSuccess ? Results.Ok(r.Value) : Problem(r.Error);
        });

        group.MapPost("/mfa/totp/verify", async (Guid userId, MfaVerifyRequest req, IIdentityService svc, CancellationToken ct) =>
            ResultsFrom(await svc.VerifyAndActivateMfaAsync(userId, req.Code, ct)));

        // admin (requires Admin + step-up + audit + admin BFF; enforced at host/policy layer)
        group.MapPost("/users/{userId:guid}/roles", async (Guid userId, AssignRoleRequest req, IIdentityService svc, CancellationToken ct) =>
            ResultsFrom(await svc.AssignRoleAsync(userId, req.Role, ct)))
            .RequireAuthorization(Policies.Admin, Policies.StepUp);

        return app;
    }

    private static IResult ResultsFrom(Result result) => result.IsSuccess ? Results.NoContent() : Problem(result.Error);

    private static IResult Problem(Error error)
    {
        var status = error.Type switch
        {
            ErrorType.Validation => StatusCodes.Status400BadRequest,
            ErrorType.Unauthorized => StatusCodes.Status401Unauthorized,
            ErrorType.Forbidden => StatusCodes.Status403Forbidden,
            ErrorType.NotFound => StatusCodes.Status404NotFound,
            ErrorType.Conflict => StatusCodes.Status409Conflict,
            _ => StatusCodes.Status500InternalServerError
        };

        return Results.Problem(
            title: error.Code,
            detail: error.Message, // no-leak; generic for auth
            statusCode: status,
            type: "https://velora.example/problems/" + error.Code);
    }
}

public sealed record RegisterUserRequest(string Email, string Password);
public sealed record LoginRequest(string Email, string Password, string? MfaCode, string? Device);
public sealed record TokenRequest(string Token);
public sealed record EmailRequest(string Email);
public sealed record ResetPasswordRequest(string Token, string NewPassword);
public sealed record MfaVerifyRequest(string Code);
public sealed record AssignRoleRequest(string Role);
