using Velora.Identity.Infrastructure;

namespace Velora.UnitTests.Identity;

public sealed class Argon2idAndPolicyTests
{
    [Fact]
    public void Argon2id_roundtrips_and_rejects_wrong()
    {
        var hasher = new Argon2idPasswordHasher();
        var hash = hasher.Hash("Correct!Horse9Battery");

        Assert.StartsWith("$argon2id$v=19$m=", hash);
        Assert.True(hasher.Verify("Correct!Horse9Battery", hash));
        Assert.False(hasher.Verify("wrong", hash));
        Assert.False(hasher.Verify("Correct!Horse9Battery", hash + "x"));
        Assert.False(hasher.Verify("x", "not-a-hash"));
    }

    [Fact]
    public void Password_policy_enforces_rules()
    {
        var policy = new PasswordPolicy();
        Assert.Empty(policy.Validate("Correct!Horse9Battery"));
        Assert.Contains("password.minLength12", policy.Validate("Short1!a"));
        Assert.Contains("password.blocked", policy.Validate("Password12345!"));
        Assert.NotEmpty(policy.Validate("alllowercase1!x"));
    }
}
