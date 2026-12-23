using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// Resolves the Identity Data Protection key ring from configuration (`DataProtection` section).
/// The key directory must be persistent and shared by every API instance that reads/writes
/// protected email-outbox or MFA rows. The application name is part of the protection purpose;
/// when it is not configured the framework default (content root path) is preserved so existing
/// local payloads stay readable. Production startup requires an explicit name.
/// </summary>
public static class IdentityDataProtection
{
    public const string ApplicationNameKey = "DataProtection:ApplicationName";
    public const string KeysPathKey = "DataProtection:KeysPath";
    public const string DefaultKeyDirectoryName = "dp-keys";

    public static string? ResolveApplicationName(IConfiguration? configuration)
    {
        var configured = configuration?[ApplicationNameKey];
        return string.IsNullOrWhiteSpace(configured) ? null : configured.Trim();
    }

    public static string ResolveKeysPath(IConfiguration? configuration)
    {
        var configured = configuration?[KeysPathKey];
        return string.IsNullOrWhiteSpace(configured)
            ? Path.Combine(AppContext.BaseDirectory, DefaultKeyDirectoryName)
            : Path.GetFullPath(configured.Trim());
    }

    public static IDataProtectionBuilder ConfigureIdentityDataProtection(
        this IDataProtectionBuilder builder,
        IConfiguration? configuration)
    {
        ArgumentNullException.ThrowIfNull(builder);
        var applicationName = ResolveApplicationName(configuration);
        if (applicationName is not null)
        {
            builder.SetApplicationName(applicationName);
        }

        return builder.PersistKeysToFileSystem(new DirectoryInfo(ResolveKeysPath(configuration)));
    }
}
