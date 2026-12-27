namespace Velora.Identity.Domain;

/// <summary>Account lifecycle. Login only allowed for <see cref="Active"/> + verified.</summary>
public enum UserStatus
{
    PendingVerification,
    Active,
    Locked,
    Disabled,
    Deleted
}

/// <summary>Progressive profile §34.4: L0 registered, L1 request, L2 quotation, L3 contract/KYC.</summary>
public enum ProfileLevel
{
    L0,
    L1,
    L2,
    L3
}

/// <summary>Role assignment object-level scope (§16/§34.4).</summary>
public sealed record Role(string Name);

/// <summary>Canonical role names §34.4.</summary>
public static class Roles
{
    public const string Customer = "Customer";
    public const string SalesAgent = "SalesAgent";
    public const string SalesManager = "SalesManager";
    public const string InventoryManager = "InventoryManager";
    public const string ContentEditor = "ContentEditor";
    public const string Finance = "Finance";
    public const string Support = "Support";
    public const string Admin = "Admin";
    public const string DataReviewer = "DataReviewer";
    public const string ContentManager = "ContentManager";

    public static readonly string[] Staff =
        [SalesAgent, SalesManager, InventoryManager, ContentEditor, Finance, Support, Admin, DataReviewer, ContentManager];

    public static readonly string[] All = [Customer, .. Staff];

    public static bool IsStaff(string role) => Staff.Contains(role, StringComparer.OrdinalIgnoreCase);

    public static bool IsAdmin(string role) => role.Equals(Admin, StringComparison.OrdinalIgnoreCase);

    /// <summary>Returns the canonical-cased role name, or null when the role is not in the allowlist.</summary>
    public static string? Canonicalize(string? role)
    {
        if (string.IsNullOrWhiteSpace(role)) return null;
        var trimmed = role.Trim();
        return All.FirstOrDefault(canonical => string.Equals(canonical, trimmed, StringComparison.OrdinalIgnoreCase));
    }

    public static bool IsCanonical(string? role) => Canonicalize(role) is not null;
}

/// <summary>Permission verb on a resource.</summary>
public sealed record PermissionRule(string Resource, string Action);

/// <summary>Versioned consent record (§27 + §34.4 + ADR-011).</summary>
public sealed record Consent(string Type, string Version, bool Granted, DateTimeOffset At);

/// <summary>MFA factor type. MFA mandatory for staff (§34.4).</summary>
public enum MfaFactorType
{
    Totp,
    Passkey
}

