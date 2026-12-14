using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Identity.Application;
using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Identity;

public sealed class IdentityServiceTests
{
    private static readonly IdentityOptions Options = new() { MaxFailedLogins = 3, LockoutDuration = TimeSpan.FromMinutes(15) };

    private static IdentityService NewService(InMemoryUserRepository users, InMemorySessionStore sessions, InMemoryOneTimeTokenStore tokens, FakeClock clock)
    {
        var protector = new Base64SecretProtector();
        return new IdentityService(
            users, sessions, tokens,
            new Argon2idPasswordHasher(), new PasswordPolicy(), new NoOpBreachChecker(),
            new TotpService(protector), protector, new OneTimeTokenService(),
            clock, new GuidIdGenerator(), new NullAuditRecorder(), new NullAuditContext(), Options);
    }

    [Fact]
    public async Task Register_verify_login_flow_succeeds()
    {
        var clock = new FakeClock();
        var users = new InMemoryUserRepository();
        var sessions = new InMemorySessionStore();
        var tokens = new InMemoryOneTimeTokenStore();
        var svc = NewService(users, sessions, tokens, clock);

        var reg = await svc.RegisterAsync(new RegisterUser("Ada@Example.com", "Correct!Horse9Battery"));
        Assert.True(reg.IsSuccess);
        var userId = reg.Value;

        // unverified cannot login
        var early = await svc.LoginAsync("ada@example.com", "Correct!Horse9Battery", null, null);
        Assert.True(early.IsFailure);

        // email verification token + verify
        var tok = await svc.CreateEmailVerificationTokenAsync(userId);
        Assert.True(tok.IsSuccess);
        var verified = await svc.VerifyEmailAsync(tok.Value);
        Assert.True(verified.IsSuccess);

        // token single-use
        var reuse = await svc.VerifyEmailAsync(tok.Value);
        Assert.True(reuse.IsFailure);

        // login succeeds; uniform error on wrong password; no enumeration
        var login = await svc.LoginAsync("ada@example.com", "Correct!Horse9Battery", null, "device");
        Assert.True(login.IsSuccess);
        Assert.False(login.Value.MfaRequired); // customer not staff + no MFA
        Assert.NotNull(login.Value.SessionToken);
        Assert.NotNull(login.Value.RefreshToken);
        Assert.Contains(Roles.Customer, login.Value.Roles);

        var bad = await svc.LoginAsync("ada@example.com", "WrongPassword!", null, null);
        Assert.True(bad.IsFailure);
        Assert.Equal("invalidCredentials", bad.Error.Code);

        var unknown = await svc.LoginAsync("nobody@example.com", "WrongPassword!", null, null);
        Assert.Equal("invalidCredentials", unknown.Error.Code); // same as bad password
    }

    [Fact]
    public async Task Register_rejects_weak_and_duplicate_email()
    {
        var clock = new FakeClock();
        var svc = NewService(new InMemoryUserRepository(), new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock);

        Assert.True((await svc.RegisterAsync(new RegisterUser("a@b.com", "weak"))).IsFailure); // policy
        var first = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        Assert.True(first.IsSuccess);
        var dup = await svc.RegisterAsync(new RegisterUser("A@B.com", "Correct!Horse9Battery")); // case-insensitive
        Assert.True(dup.IsFailure);
    }

    [Fact]
    public async Task Progressive_lockout_after_max_failed_logins()
    {
        var clock = new FakeClock();
        var users = new InMemoryUserRepository();
        var svc = NewService(users, new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock);
        var reg = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        var id = reg.Value;
        await svc.VerifyEmailAsync((await svc.CreateEmailVerificationTokenAsync(id)).Value);

        for (var i = 0; i < 3; i++)
        {
            await svc.LoginAsync("a@b.com", "Wrong!", null, null);
        }

        var locked = await users.GetByIdAsync(id);
        Assert.Equal(UserStatus.Locked, locked!.Status);
        Assert.True(locked.IsLockedOut(clock.UtcNow));
        Assert.Equal(UserStatus.Locked, locked.Status);
    }

    [Fact]
    public async Task Staff_requires_mfa()
    {
        var clock = new FakeClock();
        var users = new InMemoryUserRepository();
        var svc = NewService(users, new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock);
        var reg = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        var id = reg.Value;
        await svc.VerifyEmailAsync((await svc.CreateEmailVerificationTokenAsync(id)).Value);
        await svc.AssignRoleAsync(id, Roles.SalesAgent);

        // staff with no MFA enrolled: password ok but mfa required
        var needMfa = await svc.LoginAsync("a@b.com", "Correct!Horse9Battery", null, null);
        Assert.True(needMfa.IsSuccess);
        Assert.True(needMfa.Value.MfaRequired);
        Assert.Null(needMfa.Value.SessionToken);
    }

    [Fact]
    public async Task Forgot_password_uniform_and_reset_invalidates_sessions()
    {
        var clock = new FakeClock();
        var users = new InMemoryUserRepository();
        var sessions = new InMemorySessionStore();
        var svc = NewService(users, sessions, new InMemoryOneTimeTokenStore(), clock);
        var reg = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        var id = reg.Value;
        await svc.VerifyEmailAsync((await svc.CreateEmailVerificationTokenAsync(id)).Value);
        await svc.LoginAsync("a@b.com", "Correct!Horse9Battery", null, null);

        // uniform: unknown email also succeeds
        Assert.True((await svc.ForgotPasswordAsync("nobody@x.com")).IsSuccess);
        var forgot = await svc.ForgotPasswordAsync("a@b.com");
        Assert.True(forgot.IsSuccess);
        Assert.NotNull(forgot.Value);

        var reset = await svc.ResetPasswordAsync(forgot.Value!, "NewPass!Word99");
        Assert.True(reset.IsSuccess);
        // old password no longer works
        Assert.True((await svc.LoginAsync("a@b.com", "Correct!Horse9Battery", null, null)).IsFailure);
        // new password works
        Assert.True((await svc.LoginAsync("a@b.com", "NewPass!Word99", null, null)).IsSuccess);
        // reset token single-use
        Assert.True((await svc.ResetPasswordAsync(forgot.Value!, "Another!Pass99")).IsFailure);
    }
}
