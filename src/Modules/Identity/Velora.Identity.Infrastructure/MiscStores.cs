using System.Security.Cryptography;
using System.Text;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Infrastructure;

/// <summary>Password policy: length + complexity + common blocklist. No PII.</summary>
public sealed class PasswordPolicy : IPasswordPolicy
{
    private static readonly string[] Blocked = ["password", "12345678", "123456789", "qwerty", "letmein", "velora", "admin"];

    public IReadOnlyList<string> Validate(string password)
    {
        var errors = new List<string>();
        if (string.IsNullOrEmpty(password)) { errors.Add("password.required"); return errors; }
        if (password.Length < 12) errors.Add("password.minLength12");
        if (!password.Any(char.IsUpper)) errors.Add("password.upper");
        if (!password.Any(char.IsLower)) errors.Add("password.lower");
        if (!password.Any(char.IsDigit)) errors.Add("password.digit");
        if (!password.Any(c => !char.IsLetterOrDigit(c))) errors.Add("password.special");
        if (Blocked.Any(b => password.Contains(b, StringComparison.OrdinalIgnoreCase))) errors.Add("password.blocked");
        return errors;
    }
}

/// <summary>RBAC + object-level authorization; permission matrix `docs/security/permission-matrix.md`. Prevents IDOR.</summary>
public sealed class AuthorizationService : IAuthorizationService
{
    // role -> (resource -> actions). `*` resource/action wildcard. Object-level ownership checked separately.
    private static readonly Dictionary<string, Dictionary<string, string[]>> Matrix = new(StringComparer.OrdinalIgnoreCase)
    {
        [Roles.Customer] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Order"] = ["read", "request"],
            ["Catalog"] = ["read"],
            ["Favorites"] = ["*"],
            ["Consent"] = ["*"],
            ["User"] = ["read", "update"],
        },
        [Roles.SalesAgent] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Lead"] = ["read", "update"],
            ["Order"] = ["read", "update"],
            ["Catalog"] = ["read"],
            ["Quotation"] = ["read", "create", "update"],
            ["Listing"] = ["read"],
        },
        [Roles.SalesManager] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["*"] = ["read", "update"],
            ["Lead"] = ["*"],
            ["Order"] = ["*"],
            ["Quotation"] = ["*"],
            ["Report"] = ["read"],
            ["Listing"] = ["*"],
        },
        [Roles.InventoryManager] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Inventory"] = ["*"],
            ["Reservation"] = ["*"],
            ["Inspection"] = ["*"],
            ["Vehicle"] = ["*"],
            ["Catalog"] = ["read"],
            ["Listing"] = ["read"],
        },
        [Roles.ContentEditor] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Catalog"] = ["*"],
            ["Media"] = ["*"],
            ["Cms"] = ["*"],
            ["Content"] = ["read", "write", "submit"],
            ["Listing"] = ["read"],
        },
        [Roles.DataReviewer] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Catalog"] = ["read", "update"],
            ["Verification"] = ["*"],
            ["Listing"] = ["read"],
        },
        [Roles.ContentManager] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Catalog"] = ["*"],
            ["Media"] = ["*"],
            ["Cms"] = ["*"],
            ["Journal"] = ["*"],
            ["Content"] = ["*"],
            ["FeatureFlag"] = ["read", "update"],
            ["Listing"] = ["read"],
        },
        [Roles.Finance] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Payment"] = ["read", "confirm"],
            ["Refund"] = ["*"],
            ["Reconciliation"] = ["*"],
            ["Report"] = ["read"],
            ["Price"] = ["read", "approve"],
            ["Listing"] = ["read"],
        },
        [Roles.Support] = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Lead"] = ["read", "update"],
            ["Order"] = ["read"],
            ["Kb"] = ["read", "update"],
            ["Dispute"] = ["*"],
            ["Outbox"] = ["read"],
            ["Listing"] = ["read"],
        },
        [Roles.Admin] = new(StringComparer.OrdinalIgnoreCase) { ["*"] = ["*"] },
    };

    public bool Can(string role, string resource, string action)
    {
        if (string.IsNullOrWhiteSpace(role)) return false;
        if (!Matrix.TryGetValue(role, out var resources)) return false;
        return Match(resources, resource, action) || Match(resources, "*", action);
    }

    public bool CanAccess(string role, string resource, string action, Guid? ownerId, Guid? userId)
    {
        // Object-level (anti-IDOR): admin always; the role must grant the action; then either the
        // caller is staff (may act on any object) or the caller owns the object. A null owner id is
        // never treated as "no ownership required" for a non-staff role.
        if (Roles.IsAdmin(role)) return true;
        if (!Can(role, resource, action)) return false;
        if (Roles.IsStaff(role)) return true;
        return ownerId is not null && userId is not null && ownerId == userId;
    }

    private static bool Match(Dictionary<string, string[]> resources, string resource, string action)
    {
        if (!resources.TryGetValue(resource, out var actions) && !resources.TryGetValue("*", out actions)) return false;
        return actions.Contains("*") || actions.Contains(action, StringComparer.OrdinalIgnoreCase);
    }
}

/// <summary>One-time tokens (email verify / password reset). Random; hashed; single-use at service level.</summary>
public sealed class OneTimeTokenService : IOneTimeTokenService
{
    public string Create() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    public string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}

/// <summary>At-rest secret protection. Production uses KMS/Data Protection + key_version; this is a local fallback. Never logs.</summary>
public sealed class Base64SecretProtector : ISecretProtector
{
    public string Protect(string plaintext) => Convert.ToBase64String(Encoding.UTF8.GetBytes(plaintext));

    public string Unprotect(string protectedValue) => Encoding.UTF8.GetString(Convert.FromBase64String(protectedValue));
}
