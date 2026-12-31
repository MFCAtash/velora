using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Velora.Identity.Domain;

namespace Velora.Identity.Api.Security;

/// <summary>RBAC policy names + canonical role mapping (§16/§34.4). Object-level authz is enforced separately.</summary>
public static class Policies
{
    public const string Admin = "Velora.Admin";
    public const string Finance = "Velora.Finance";
    public const string Authenticated = "Velora.Authenticated";
    public const string StepUp = "Velora.StepUp";
    /// <summary>Read-only audit log: Finance/Support/Admin (ADR-019).</summary>
    public const string AuditLogRead = "Velora.AuditLogRead";

    public static void Register(AuthorizationOptions options)
    {
        options.AddPolicy(Authenticated, p => p.RequireAuthenticatedUser());
        // P4-1: MFA mandatory for staff; `amr=mfa` set at sign-in. Customer not required.
        options.AddPolicy(Admin, p => p.RequireAuthenticatedUser().RequireRole(Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(Finance, p => p.RequireAuthenticatedUser().RequireRole(Roles.Finance, Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(AuditLogRead, p => p.RequireAuthenticatedUser().RequireRole(Roles.Finance, Roles.Support, Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        // Step-up: authenticated with MFA AND a fresh `step_up_at` timestamp (login or /auth/step-up).
        options.AddPolicy(StepUp, p => p.RequireAuthenticatedUser()
            .RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa)
            .AddRequirements(new StepUpRequirement()));
    }
}

public static class SecurityClaims
{
    public const string SecurityStamp = "security_stamp";
    public const string SessionId = "velora_session_id";
    public const string Amr = "amr";
    public const string AmrMfa = "mfa";
    public const string ObjectOwner = "owner_id";
    public const string StepUpAt = "step_up_at";

    public static string StepUpAtValue(DateTimeOffset now) =>
        now.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture);
}

/// <summary>Maximum age of a recent MFA re-authentication for step-up endpoints.</summary>
public sealed class StepUpOptions
{
    public const string SectionName = "Identity:StepUp";

    public TimeSpan MaxAge { get; set; } = TimeSpan.FromMinutes(15);
}

/// <summary>Marker requirement; freshness is evaluated by <see cref="StepUpAuthorizationHandler"/>.</summary>
public sealed class StepUpRequirement : IAuthorizationRequirement;

/// <summary>
/// Enforces step-up freshness: requires `amr=mfa` and a `step_up_at` claim within
/// <see cref="StepUpOptions.MaxAge"/>. A claim from a previous login expires even though the
/// authentication cookie itself is still valid; the caller must re-authenticate via
/// <c>POST /api/v1/auth/step-up</c>.
/// </summary>
public sealed class StepUpAuthorizationHandler(
    TimeProvider timeProvider,
    IOptions<StepUpOptions> options) : AuthorizationHandler<StepUpRequirement>
{
    private static readonly TimeSpan ClockSkew = TimeSpan.FromMinutes(1);

    protected override Task HandleRequirementAsync(AuthorizationHandlerContext context, StepUpRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true) return Task.CompletedTask;
        if (!context.User.HasClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa)) return Task.CompletedTask;

        var raw = context.User.FindFirst(SecurityClaims.StepUpAt)?.Value;
        if (!long.TryParse(raw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var unixSeconds))
        {
            return Task.CompletedTask;
        }

        DateTimeOffset issuedAt;
        try
        {
            issuedAt = DateTimeOffset.FromUnixTimeSeconds(unixSeconds);
        }
        catch (ArgumentOutOfRangeException)
        {
            return Task.CompletedTask;
        }

        var now = timeProvider.GetUtcNow();
        var maxAge = options.Value.MaxAge;
        if (maxAge <= TimeSpan.Zero) return Task.CompletedTask;
        if (issuedAt > now + ClockSkew) return Task.CompletedTask;
        if (now - issuedAt <= maxAge)
        {
            context.Succeed(requirement);
        }

        return Task.CompletedTask;
    }
}
