using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Velora.BuildingBlocks.Api;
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
    public static IEndpointRouteBuilder MapIdentityEndpoints(
        this IEndpointRouteBuilder app,
        IHostEnvironment environment,
        IConfiguration configuration)
    {
        var group = app.MapGroup("/api/v1/auth")
            .WithTags("Identity")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on all unsafe verbs

        // Session probe for the SPA: the only way the browser learns who the HttpOnly cookie belongs to.
        group.MapGet("/me", async (ClaimsPrincipal principal, IUserRepository users, CancellationToken ct) =>
        {
            if (principal.Identity?.IsAuthenticated != true) return Results.Unauthorized();
            if (!Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)) return Results.Unauthorized();

            var user = await users.GetByIdAsync(userId, ct);
            var roles = principal.FindAll(ClaimTypes.Role).Select(claim => claim.Value).ToArray();
            var email = principal.FindFirstValue(ClaimTypes.Email) ?? user?.Email.Value ?? string.Empty;
            return Results.Ok(new MeResponse(
                userId,
                email,
                roles,
                user?.MfaEnabled ?? false,
                user?.EmailVerified ?? false,
                user?.DisplayName ?? string.Empty));
        }).RequireAuthorization().WithName("GetCurrentUser").Produces<MeResponse>();

        // CSRF token issuance; then `X-CSRF-TOKEN` header required on all unsafe verbs.
        group.MapGet("/antiforgery", (IAntiforgery antiforgery, Microsoft.AspNetCore.Http.HttpContext ctx) =>
        {
            var tokens = antiforgery.GetAndStoreTokens(ctx);
            return Results.Ok(new { token = tokens.RequestToken, headerName = tokens.HeaderName });
        }).WithName("GetAntiforgeryToken");

        group.MapPost("/register", async (RegisterUserRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            var result = await svc.RegisterAsync(new RegisterUser(req.Email, req.Password), ct);
            if (result.IsFailure) return Problem(result.Error);

            // The account exists even if the queue write fails; report the outcome honestly instead
            // of claiming an email was sent. The client can retry through /email/resend.
            var email = await svc.SendEmailVerificationAsync(result.Value, ct);
            return Results.Created(
                $"/api/v1/users/{result.Value}",
                new { id = result.Value, verificationEmailQueued = email.IsSuccess });
        });

        // Uniform resend (rate-limited); never reveals whether the address exists or is verified.
        group.MapPost("/email/resend", async (EmailRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            await svc.ResendVerificationEmailAsync(req.Email, ct);
            return Results.Ok(new { status = "ok" });
        })
        .RequireRateLimiting("password");

        group.MapPost("/email/verify", async (TokenRequest req, IIdentityService svc, CancellationToken ct) =>
            ResultsFrom(await svc.VerifyEmailAsync(req.Token, ct)));

        group.MapPost("/login", async (LoginRequest req, IIdentityService svc, IAuditSink audit, HttpContext http, TimeProvider timeProvider, CancellationToken ct) =>
        {
            var r = await svc.LoginAsync(req.Email, req.Password, req.MfaCode, req.Device, ct);
            if (r.IsSuccess && !r.Value.MfaRequired)
            {
                // Only an MFA-verified login earns the `amr=mfa` claim (and a fresh step-up
                // timestamp). A plain password login of a non-MFA customer gets neither.
                var now = timeProvider.GetUtcNow();
                var principal = BuildPrincipal(r.Value, r.Value.MfaAuthenticated ? now : null);

                // Sign in with the default cookie scheme (its cookie is named `velora.auth`), then
                // return a session summary. Session/refresh tokens are HttpOnly cookie material and
                // are NEVER echoed back to scripts in the response body.
                await http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
                SetRefreshCookie(http, r.Value, environment);
                await AuditAsync(audit, http, r.Value.UserId, "auth.login", "User", r.Value.UserId.ToString(), "success", ct);
                return Results.Ok(new LoginResponse(r.Value.UserId, r.Value.Email, MfaRequired: false, r.Value.Roles));
            }

            // No cookie on failed auth or when MFA is still required.
            if (r.IsSuccess)
            {
                await AuditAsync(audit, http, r.Value.UserId, "auth.login", "User", r.Value.UserId.ToString(), "mfa_required", ct);
                return Results.Ok(new LoginResponse(r.Value.UserId, r.Value.Email, MfaRequired: true, r.Value.Roles));
            }

            // Uniform failure: never reveal whether the account exists / is locked (no enumeration).
            await AuditAsync(audit, http, null, "auth.login", "User", null, "failure", ct);
            return Problem(r.Error);
        })
        .RequireRateLimiting("login")
        .Produces<LoginResponse>();

        // Web logout: revoke only the caller's own server session (taken from the signed cookie
        // claim; no client-supplied session id is trusted), then always clear both cookies.
        group.MapPost("/logout", async (HttpContext http, IIdentityService svc, IAuditSink audit, CancellationToken ct) =>
        {
            var actor = CurrentUserId(http);
            Guid? ownSessionId = Guid.TryParse(http.User.FindFirstValue(SecurityClaims.SessionId), out var parsed)
                ? parsed
                : null;
            if (actor is not null && ownSessionId is { } id && id != Guid.Empty)
            {
                await svc.LogoutAsync(id, ct);
            }

            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            DeleteRefreshCookie(http, environment);
            await AuditAsync(audit, http, actor, "auth.logout", "Session", ownSessionId?.ToString(), "success", ct);
            return Results.NoContent();
        });
        group.MapPost("/logout-all", async (Guid userId, HttpContext http, IIdentityService svc, IAuditSink audit, CancellationToken ct) =>
        {
            if (!IsCurrentUser(http, userId))
            {
                await AuditAsync(audit, http, userId, "auth.logout-all", "User", userId.ToString(), "forbidden", ct);
                return Forbidden();
            }

            var result = await svc.LogoutAllAsync(userId, ct);
            await AuditAsync(audit, http, userId, "auth.logout-all", "User", userId.ToString(),
                result.IsSuccess ? "success" : "failure", ct);
            return ResultsFrom(result);
        })
            .RequireAuthorization();
        group.MapPost("/refresh", async (IIdentityService svc, IAuditSink audit, HttpContext http, TimeProvider timeProvider, CancellationToken ct) =>
        {
            // Refresh token lives only in an HttpOnly cookie; it is never accepted from or
            // returned to scripts in the body.
            var token = http.Request.Cookies[RefreshCookieName];
            if (string.IsNullOrWhiteSpace(token))
            {
                await AuditAsync(audit, http, null, "auth.refresh", "Session", null, "failure", ct);
                return Problem(Error.Unauthorized("invalidCredentials", "Invalid refresh token."));
            }

            var r = await svc.RefreshAsync(token, ct);
            if (r.IsSuccess)
            {
                var principal = BuildPrincipal(r.Value, null);
                await http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
                SetRefreshCookie(http, r.Value, environment);
                await AuditAsync(audit, http, r.Value.UserId, "auth.refresh", "Session", r.Value.SessionId?.ToString(), "success", ct);
                return Results.Ok(new LoginResponse(r.Value.UserId, r.Value.Email, MfaRequired: false, r.Value.Roles));
            }

            DeleteRefreshCookie(http, environment);
            await AuditAsync(audit, http, null, "auth.refresh", "Session", null, "failure", ct);
            return Problem(r.Error);
        })
        .RequireRateLimiting("password");

        group.MapPost("/forgot-password", async (EmailRequest req, IIdentityService svc, CancellationToken ct) =>
        {
            await svc.RequestPasswordResetAsync(req.Email, ct); // uniform; queues email when the account exists
            return Results.Ok(new { status = "ok" });
        })
        .RequireRateLimiting("password");

        group.MapPost("/reset-password", async (ResetPasswordRequest req, IIdentityService svc, CancellationToken ct) =>
            ResultsFrom(await svc.ResetPasswordAsync(req.Token, req.NewPassword, ct)))
        .RequireRateLimiting("password");

        group.MapPost("/mfa/totp/enroll", async (Guid userId, HttpContext http, IIdentityService svc, CancellationToken ct) =>
        {
            // Security: callers may only enroll MFA for their own account; arbitrary user ids are rejected.
            if (!IsCurrentUser(http, userId)) return Forbidden();

            var r = await svc.EnrollTotpAsync(userId, ct);
            return r.IsSuccess ? Results.Ok(r.Value) : Problem(r.Error);
        })
        .RequireAuthorization()
        .RequireRateLimiting("mfa");

        group.MapPost("/mfa/totp/verify", async (Guid userId, MfaVerifyRequest req, IIdentityService svc, HttpContext http, CancellationToken ct) =>
            !IsCurrentUser(http, userId)
                ? Forbidden()
                : ResultsFrom(await svc.VerifyAndActivateMfaAsync(userId, req.Code, ct)))
            .RequireAuthorization()
            .RequireRateLimiting("mfa");

        // Step-up: re-verify the current password (+ MFA when enrolled/staff) and issue a fresh
        // `step_up_at` claim. Used by sensitive endpoints whose `Velora.StepUp` policy expires.
        group.MapPost("/step-up", async (StepUpRequest req, IIdentityService svc, IAuditSink audit, HttpContext http, TimeProvider timeProvider, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } currentUserId) return Results.Unauthorized();
            var email = http.User.FindFirstValue(ClaimTypes.Email);
            if (string.IsNullOrWhiteSpace(email))
            {
                await AuditAsync(audit, http, currentUserId, "auth.step-up", "User", currentUserId.ToString(), "failure", ct);
                return Problem(Error.Unauthorized("auth.step_up_failed", "Re-authentication failed."));
            }

            var r = await svc.LoginAsync(email, req.Password, req.MfaCode, "step-up", ct);
            if (!r.IsSuccess || r.Value.MfaRequired || !r.Value.MfaAuthenticated || r.Value.UserId != currentUserId)
            {
                var mfaRequired = r.IsSuccess && (r.Value.MfaRequired || !r.Value.MfaAuthenticated);
                await AuditAsync(audit, http, currentUserId, "auth.step-up", "User", currentUserId.ToString(),
                    mfaRequired ? "mfa_required" : "failure", ct);
                return mfaRequired
                    ? Problem(Error.Unauthorized("auth.step_up_mfa_required", "A valid MFA code is required."))
                    : Problem(r.IsSuccess
                        ? Error.Unauthorized("auth.step_up_failed", "Re-authentication failed.")
                        : r.Error);
            }

            await http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, BuildPrincipal(r.Value, timeProvider.GetUtcNow()));
            SetRefreshCookie(http, r.Value, environment);
            await AuditAsync(audit, http, currentUserId, "auth.step-up", "User", currentUserId.ToString(), "success", ct);
            return Results.NoContent();
        })
            .RequireAuthorization()
            .RequireRateLimiting("password")
            .WithName("StepUp")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        // ---------------- Self-service account management ----------------
        group.MapPut("/me/profile", async (UpdateProfileRequest req, IIdentityService svc, IAuditSink audit, HttpContext http, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } userId) return Results.Unauthorized();
            var r = await svc.UpdateProfileAsync(userId, req.DisplayName, ct);
            if (r.IsFailure) return Problem(r.Error);
            await AuditAsync(audit, http, userId, "account.profile.update", "User", userId.ToString(), "success", ct);
            return Results.NoContent();
        })
            .RequireAuthorization()
            .WithName("UpdateMyProfile")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/me/change-password", async (ChangePasswordRequest req, IIdentityService svc, IAuditSink audit, HttpContext http, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } userId) return Results.Unauthorized();
            var r = await svc.ChangePasswordAsync(userId, req.CurrentPassword, req.NewPassword, ct);
            if (r.IsFailure)
            {
                await AuditAsync(audit, http, userId, "account.password.change", "User", userId.ToString(), "failure", ct);
                return Problem(r.Error);
            }

            // Every session was revoked and the security stamp changed: clear the browser cookies.
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            DeleteRefreshCookie(http, environment);
            await AuditAsync(audit, http, userId, "account.password.change", "User", userId.ToString(), "success", ct);
            return Results.NoContent();
        })
            .RequireAuthorization()
            .RequireRateLimiting("password")
            .WithName("ChangeMyPassword")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/me/sessions", async (IIdentityService svc, HttpContext http, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } userId) return Results.Unauthorized();
            var currentSessionId = Guid.TryParse(http.User.FindFirstValue(SecurityClaims.SessionId), out var parsed) ? parsed : (Guid?)null;
            var r = await svc.ListSessionsAsync(userId, ct);
            return r.IsSuccess
                ? Results.Ok(r.Value
                    .Select(s => new SessionResponse(s.Id, s.Device, s.CreatedAt, s.ExpiresAt, s.Id == currentSessionId))
                    .ToList())
                : Problem(r.Error);
        })
            .RequireAuthorization()
            .WithName("ListMySessions")
            .Produces<IReadOnlyList<SessionResponse>>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapDelete("/me/sessions/{id:guid}", async (Guid id, IIdentityService svc, IAuditSink audit, HttpContext http, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } userId) return Results.Unauthorized();
            var r = await svc.RevokeSessionAsync(userId, id, ct);
            if (r.IsFailure) return Problem(r.Error);

            var currentSessionId = Guid.TryParse(http.User.FindFirstValue(SecurityClaims.SessionId), out var parsed) ? parsed : (Guid?)null;
            if (currentSessionId == id)
            {
                await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                DeleteRefreshCookie(http, environment);
            }

            await AuditAsync(audit, http, userId, "account.session.revoke", "Session", id.ToString(), "success", ct);
            return Results.NoContent();
        })
            .RequireAuthorization()
            .WithName("RevokeMySession")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/me/export", async (IUserPrivacyService privacy, IAuditSink audit, HttpContext http, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } userId) return Results.Unauthorized();
            var json = await privacy.ExportAsync(userId, ct);
            if (json is null) return Results.NotFound();
            await AuditAsync(audit, http, userId, "account.data.export", "User", userId.ToString(), "success", ct);
            return Results.File(
                System.Text.Encoding.UTF8.GetBytes(json),
                "application/json; charset=utf-8",
                "velora-account-export.json");
        })
            .RequireAuthorization()
            .WithName("ExportMyAccountData")
            .Produces(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/me/delete", async (DeleteAccountRequest req, IUserRepository users, IPasswordHasher passwordHasher, IUserPrivacyService privacy, IAuditSink audit, HttpContext http, CancellationToken ct) =>
        {
            if (CurrentUserId(http) is not { } userId) return Results.Unauthorized();
            var user = await users.GetByIdAsync(userId, ct);
            if (user?.PasswordHash is null || !passwordHasher.Verify(req.Password ?? string.Empty, user.PasswordHash))
            {
                await AuditAsync(audit, http, userId, "account.delete", "User", userId.ToString(), "failure", ct);
                return Problem(Error.Validation("password.current_invalid", "Password is incorrect."));
            }

            var deleted = await privacy.RequestDeletionAsync(userId, ct);
            if (!deleted) return Results.NotFound();
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            DeleteRefreshCookie(http, environment);
            await AuditAsync(audit, http, userId, "account.delete", "User", userId.ToString(), "success", ct);
            return Results.NoContent();
        })
            .RequireAuthorization()
            .RequireRateLimiting("password")
            .WithName("DeleteMyAccount")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        // admin (requires Admin + fresh step-up + audit + admin BFF; enforced at host/policy layer)
        group.MapPost("/users/{userId:guid}/roles", async (Guid userId, AssignRoleRequest req, IIdentityService svc, IAuditSink audit, HttpContext http, CancellationToken ct) =>
        {
            var result = await RoleAssignment.AssignAsync(
                svc,
                audit,
                CurrentUserId(http),
                userId,
                req.Role,
                http.TraceIdentifier,
                http.Connection.RemoteIpAddress?.ToString(),
                ct);
            return ResultsFrom(result);
        })
            .RequireAuthorization(Policies.Admin, Policies.StepUp);

        // Local-development mail substitute (explicitly opt-in, never mapped in production).
        // Production delivers tokens out-of-band through the email provider; these routes exist so
        // the browser flow (register -> verify -> login -> reset) is testable end-to-end on localhost.
        // Excluded from the exported OpenAPI contract on purpose.
        if (environment.IsDevelopment() && configuration.GetValue<bool>("Identity:ExposeDevTokens"))
        {
            group.MapPost("/dev/email-verification-token", async (Guid userId, IIdentityService svc, CancellationToken ct) =>
            {
                var r = await svc.CreateEmailVerificationTokenAsync(userId, ct);
                return r.IsSuccess ? Results.Ok(new { token = r.Value }) : Problem(r.Error);
            })
            .ExcludeFromDescription();

            group.MapPost("/dev/password-reset-token", async (EmailRequest req, IIdentityService svc, CancellationToken ct) =>
            {
                var r = await svc.ForgotPasswordAsync(req.Email, ct);
                return r.IsSuccess ? Results.Ok(new { token = r.Value }) : Problem(r.Error);
            })
            .ExcludeFromDescription();
        }

        app.MapAuditEndpoints();

        return app;
    }

    private const string RefreshCookieName = "velora.refresh";

    private static ClaimsPrincipal BuildPrincipal(AuthResult result, DateTimeOffset? stepUpAt)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, result.UserId.ToString()),
            // Antiforgery binds the request token to the principal name; without this the
            // token issued after sign-in would still be validated as anonymous.
            new(ClaimTypes.Name, result.Email),
            new(ClaimTypes.Email, result.Email),
        };

        // `amr=mfa` and `step_up_at` are only asserted when MFA was actually verified.
        if (result.MfaAuthenticated)
        {
            claims.Add(new Claim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
            if (stepUpAt is { } fresh)
            {
                claims.Add(new Claim(SecurityClaims.StepUpAt, SecurityClaims.StepUpAtValue(fresh)));
            }
        }

        if (result.SessionId is { } sessionId)
        {
            claims.Add(new Claim(SecurityClaims.SessionId, sessionId.ToString()));
        }

        claims.AddRange(result.Roles.Select(role => new Claim(ClaimTypes.Role, role)));
        var identity = new ClaimsIdentity(claims, "velora", ClaimTypes.Name, ClaimTypes.Role);
        return new ClaimsPrincipal(identity);
    }

    private static void SetRefreshCookie(HttpContext http, AuthResult result, IHostEnvironment environment)
    {
        if (string.IsNullOrWhiteSpace(result.RefreshToken)) return;
        var securePolicy = environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        http.Response.Cookies.Append(RefreshCookieName, result.RefreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = securePolicy == CookieSecurePolicy.Always || http.Request.IsHttps,
            SameSite = SameSiteMode.Strict,
            Path = "/api/v1/auth",
            IsEssential = true,
            Expires = result.RefreshExpiresAt ?? result.ExpiresAt ?? DateTimeOffset.UtcNow.AddDays(14),
        });
    }

    private static void DeleteRefreshCookie(HttpContext http, IHostEnvironment environment)
    {
        var securePolicy = environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        http.Response.Cookies.Delete(RefreshCookieName, new CookieOptions
        {
            HttpOnly = true,
            Secure = securePolicy == CookieSecurePolicy.Always || http.Request.IsHttps,
            SameSite = SameSiteMode.Strict,
            Path = "/api/v1/auth",
        });
    }

    private static bool IsCurrentUser(HttpContext http, Guid userId) =>
        Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var currentUserId)
        && currentUserId == userId;

    private static Guid? CurrentUserId(HttpContext http) =>
        Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) ? userId : null;

    /// <summary>
    /// Appends a security event to the shared audit log. Only metadata + correlation are recorded;
    /// no emails, passwords, tokens or request bodies.
    /// </summary>
    private static Task AuditAsync(
        IAuditSink audit,
        HttpContext http,
        Guid? actorUserId,
        string action,
        string resource,
        string? resourceId,
        string outcome,
        CancellationToken cancellationToken) =>
        audit.WriteAsync(
            new AuditEvent(
                DateTimeOffset.UtcNow,
                actorUserId,
                action,
                resource,
                resourceId,
                outcome,
                http.TraceIdentifier,
                http.Connection.RemoteIpAddress?.ToString()),
            cancellationToken);

    private static ProblemHttpResult Forbidden() =>
        ApiResultExtensions.Problem(Error.Forbidden("auth.forbidden", "You do not have permission to perform this action."));

    private static IResult ResultsFrom(Result result) => result.IsSuccess ? Results.NoContent() : Problem(result.Error);

    // Delegates to the shared factory so Identity returns the same problem shape as every module (ADR-020).
    private static ProblemHttpResult Problem(Error error) => ApiResultExtensions.Problem(error);
}

public sealed record RegisterUserRequest(string Email, string Password);
public sealed record LoginRequest(string Email, string Password, string? MfaCode, string? Device);
public sealed record TokenRequest(string Token);
public sealed record EmailRequest(string Email);
public sealed record ResetPasswordRequest(string Token, string NewPassword);
public sealed record MfaVerifyRequest(string Code);
public sealed record StepUpRequest(string Password, string? MfaCode);
public sealed record AssignRoleRequest(string Role);
public sealed record MeResponse(Guid UserId, string Email, string[] Roles, bool MfaEnabled, bool EmailVerified, string DisplayName);
public sealed record LoginResponse(Guid UserId, string Email, bool MfaRequired, string[] Roles);
public sealed record UpdateProfileRequest(string? DisplayName);
public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);
public sealed record DeleteAccountRequest(string Password);
public sealed record SessionResponse(Guid Id, string? Device, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt, bool IsCurrent);
