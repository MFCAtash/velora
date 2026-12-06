using Microsoft.AspNetCore.DataProtection;
using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// ASP.NET Core Data Protection backed <see cref="ISecretProtector"/> (P4-3).
/// Key ring managed by `AddDataProtection` (persist to a shared store / KMS-backed key ring in production;
/// key_version + rotation). Never logs plaintext or protected output. Base64 fallback only for local/tests.
/// </summary>
public sealed class DataProtectionSecretProtector : ISecretProtector
{
    private readonly IDataProtector _protector;

    public const string Purpose = "Velora.Identity.Secrets.v1";

    public DataProtectionSecretProtector(IDataProtectionProvider provider)
    {
        ArgumentNullException.ThrowIfNull(provider);
        _protector = provider.CreateProtector(Purpose);
    }

    public string Protect(string plaintext)
    {
        ArgumentNullException.ThrowIfNull(plaintext);
        return _protector.Protect(plaintext);
    }

    public string Unprotect(string protectedValue)
    {
        ArgumentNullException.ThrowIfNull(protectedValue);
        return _protector.Unprotect(protectedValue);
    }
}
