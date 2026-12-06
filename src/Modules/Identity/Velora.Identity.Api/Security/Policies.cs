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

    public static void Register(AuthorizationOptions options)
    {
        options.AddPolicy(Authenticated, p => p.RequireAuthenticatedUser());
        options.AddPolicy(Admin, p => p.RequireAuthenticatedUser().RequireRole(Roles.Admin));
        options.AddPolicy(Staff, p => p.RequireAuthenticatedUser().RequireRole(Roles.Staff));
        options.AddPolicy(Finance, p => p.RequireAuthenticatedUser().RequireRole(Roles.Finance, Roles.Admin));
        options.AddPolicy(InventoryManager, p => p.RequireAuthenticatedUser().RequireRole(Roles.InventoryManager, Roles.Admin));
        options.AddPolicy(Sales, p => p.RequireAuthenticatedUser().RequireRole(Roles.SalesAgent, Roles.SalesManager, Roles.Admin));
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
