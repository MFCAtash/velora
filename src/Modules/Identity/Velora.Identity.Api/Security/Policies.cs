using Microsoft.AspNetCore.Authorization;
using Velora.Identity.Domain;

namespace Velora.Identity.Api.Security;

/// <summary>RBAC policy names + canonical role mapping (§16/§34.4). Object-level authz is enforced separately.</summary>
public static class Policies
{
    public const string Admin = "Velora.Admin";
    public const string Staff = "Velora.Staff";
    public const string Finance = "Velora.Finance";
    public const string InventoryManager = "Velora.InventoryManager";
    public const string Sales = "Velora.Sales";
    public const string Authenticated = "Velora.Authenticated";
    public const string StepUp = "Velora.StepUp";
    /// <summary>Read-only audit log: Finance/Support/Admin (ADR-019).</summary>
    public const string AuditLogRead = "Velora.AuditLogRead";

    public static void Register(AuthorizationOptions options)
    {
        options.AddPolicy(Authenticated, p => p.RequireAuthenticatedUser());
        // P4-1: MFA mandatory for staff; `amr=mfa` set at sign-in. Customer not required.
        options.AddPolicy(Admin, p => p.RequireAuthenticatedUser().RequireRole(Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(Staff, p => p.RequireAuthenticatedUser().RequireRole(Roles.Staff).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(Finance, p => p.RequireAuthenticatedUser().RequireRole(Roles.Finance, Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(InventoryManager, p => p.RequireAuthenticatedUser().RequireRole(Roles.InventoryManager, Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(Sales, p => p.RequireAuthenticatedUser().RequireRole(Roles.SalesAgent, Roles.SalesManager, Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        options.AddPolicy(AuditLogRead, p => p.RequireAuthenticatedUser().RequireRole(Roles.Finance, Roles.Support, Roles.Admin).RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
        // Step-up: recently re-authenticated (amr claim set at sign-in; MFA admin mandatory).
        options.AddPolicy(StepUp, p => p.RequireAuthenticatedUser().RequireClaim(SecurityClaims.Amr, SecurityClaims.AmrMfa));
    }
}

public static class SecurityClaims
{
    public const string SecurityStamp = "security_stamp";
    public const string Amr = "amr";
    public const string AmrMfa = "mfa";
    public const string ObjectOwner = "owner_id";
}
