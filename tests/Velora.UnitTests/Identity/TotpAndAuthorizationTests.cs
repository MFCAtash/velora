using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;

namespace Velora.UnitTests.Identity;

public sealed class TotpAndAuthorizationTests
{
    private sealed class NoopProtector : Velora.Identity.Application.ISecretProtector
    {
        public string Protect(string plaintext) => plaintext;
        public string Unprotect(string protectedValue) => protectedValue;
    }

    [Fact]
    public void Totp_creates_secret_and_otpauth_and_rejects_bad_code()
    {
        var svc = new TotpService(new NoopProtector());
        var (base32, url) = svc.CreateTotpSecret("user@example.com");

        Assert.False(string.IsNullOrWhiteSpace(base32));
        Assert.StartsWith("otpauth://totp/", url);
        Assert.Contains("secret=", url);
        Assert.Contains("issuer=VELORA", url);
        Assert.False(svc.VerifyTotp(base32, "000000", DateTimeOffset.UtcNow));
        Assert.False(svc.VerifyTotp(base32, "abc", DateTimeOffset.UtcNow));
    }

    [Fact]
    public void Recovery_codes_are_single_use_shaped_and_hashed()
    {
        var svc = new TotpService(new NoopProtector());
        var (plaintext, hashes) = svc.GenerateRecoveryCodes(10);

        Assert.Equal(10, plaintext.Count);
        Assert.Equal(10, hashes.Count);
        Assert.All(plaintext, p => Assert.Equal(16, p.Length));
        Assert.DoesNotContain(plaintext, p => hashes.Contains(p)); // hashed, not plaintext
    }

    [Fact]
    public void Authorization_rbac_and_object_level_anti_idor()
    {
        var authz = new AuthorizationService();
        var owner = Guid.NewGuid();
        var other = Guid.NewGuid();

        // RBAC
        Assert.True(authz.Can(Roles.Admin, "Order", "update"));
        Assert.True(authz.Can(Roles.Customer, "Order", "read"));
        Assert.False(authz.Can(Roles.Customer, "Price", "approve"));
        Assert.True(authz.Can(Roles.Finance, "Price", "approve"));

        // Object-level anti-IDOR: customer cannot read others' order
        Assert.True(authz.CanAccess(Roles.Customer, "Order", "read", owner, owner));
        Assert.False(authz.CanAccess(Roles.Customer, "Order", "read", other, owner));
        // staff with permission can access
        Assert.True(authz.CanAccess(Roles.SalesManager, "Order", "read", other, owner));
    }
}
