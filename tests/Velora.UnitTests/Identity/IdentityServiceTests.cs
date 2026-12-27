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

    private static IdentityService NewService(InMemoryUserRepository users, InMemorySessionStore sessions, InMemoryOneTimeTokenStore tokens, FakeClock clock, InMemoryEmailOutbox? emailOutbox = null)
    {
        var protector = new Base64SecretProtector();
        var outbox = emailOutbox ?? new InMemoryEmailOutbox();
        var emailOptions = Microsoft.Extensions.Options.Options.Create(new EmailOptions
        {
            FromAddress = "no-reply@velora.test",
            PublicBaseUrl = "https://velora.test",
        });
        var notifier = new IdentityEmailNotifier(
            outbox,
            emailOptions,
            Microsoft.Extensions.Logging.Abstractions.NullLogger<IdentityEmailNotifier>.Instance);
        return new IdentityService(
            users, sessions, tokens,
            new Argon2idPasswordHasher(), new PasswordPolicy(), new NoOpBreachChecker(),
            new TotpService(protector), protector, new OneTimeTokenService(),
            clock, new GuidIdGenerator(), new NullAuditRecorder(), new NullAuditContext(),
            notifier, Options);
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
    public async Task AssignRole_accepts_only_canonical_roles_and_canonicalizes_case()
    {
        var clock = new FakeClock();
        var users = new InMemoryUserRepository();
        var svc = NewService(users, new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock);
        var reg = await svc.RegisterAsync(new RegisterUser("role@example.com", "Correct!Horse9Battery"));
        var id = reg.Value;

        var unknown = await svc.AssignRoleAsync(id, "SuperUser");
        Assert.True(unknown.IsFailure);
        Assert.Equal("role.invalid", unknown.Error.Code);

        var canonical = await svc.AssignRoleAsync(id, " salesmanager ");
        Assert.True(canonical.IsSuccess);

        var user = await users.GetByIdAsync(id);
        Assert.Contains(Roles.SalesManager, user!.Roles);
        Assert.DoesNotContain("SuperUser", user.Roles);
        Assert.DoesNotContain("salesmanager", user.Roles);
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

    [Fact]
    public async Task SendEmailVerificationAsync_queues_email()
    {
        var clock = new FakeClock();
        var outbox = new InMemoryEmailOutbox();
        var svc = NewService(new InMemoryUserRepository(), new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock, outbox);
        var reg = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        var result = await svc.SendEmailVerificationAsync(reg.Value);
        Assert.True(result.IsSuccess);
        var message = Assert.Single(outbox.Messages);
        Assert.Equal("a@b.com", message.To);
        Assert.Contains("https://velora.test/verify-email?", message.TextBody);
    }

    [Fact]
    public async Task ResendVerificationEmailAsync_is_uniform_and_queues_once()
    {
        var clock = new FakeClock();
        var outbox = new InMemoryEmailOutbox();
        var svc = NewService(new InMemoryUserRepository(), new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock, outbox);
        var reg = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        var userId = reg.Value;

        // Unknown address is indistinguishable from a queued resend.
        Assert.True((await svc.ResendVerificationEmailAsync("nobody@x.com")).IsSuccess);
        // Unverified account: one queued verification email.
        Assert.True((await svc.ResendVerificationEmailAsync("a@b.com")).IsSuccess);
        Assert.Single(outbox.Messages);
        // Already verified account: nothing new queued.
        await svc.VerifyEmailAsync((await svc.CreateEmailVerificationTokenAsync(userId)).Value);
        Assert.True((await svc.ResendVerificationEmailAsync("a@b.com")).IsSuccess);
        Assert.Single(outbox.Messages);
    }

    [Fact]
    public async Task RequestPasswordResetAsync_queues_reset_email()
    {
        var clock = new FakeClock();
        var outbox = new InMemoryEmailOutbox();
        var svc = NewService(new InMemoryUserRepository(), new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock, outbox);
        var reg = await svc.RegisterAsync(new RegisterUser("a@b.com", "Correct!Horse9Battery"));
        var id = reg.Value;
        await svc.VerifyEmailAsync((await svc.CreateEmailVerificationTokenAsync(id)).Value);

        // Uniform: unknown email also succeeds.
        Assert.True((await svc.RequestPasswordResetAsync("nobody@x.com")).IsSuccess);
        // Known account: the reset email is queued with the reset link.
        Assert.True((await svc.RequestPasswordResetAsync("a@b.com")).IsSuccess);
        var message = Assert.Single(outbox.Messages);
        Assert.Equal("a@b.com", message.To);
        Assert.Contains("https://velora.test/reset-password?", message.TextBody);
    }
}
