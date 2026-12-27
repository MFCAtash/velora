using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Identity.Api.Security;
using Velora.Identity.Application;
using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Security;

public sealed class RoleAssignmentTests
{
    private static readonly IdentityOptions Options = new() { MaxFailedLogins = 3, LockoutDuration = TimeSpan.FromMinutes(15) };

    [Fact]
    public async Task Admin_role_assignment_delegates_to_identity_and_audits_the_real_outcome()
    {
        var clock = new FakeClock();
        var users = new InMemoryUserRepository();
        var identity = NewService(users, new InMemorySessionStore(), new InMemoryOneTimeTokenStore(), clock);
        var registered = await identity.RegisterAsync(new RegisterUser("target@example.com", "Correct!Horse9Battery"));
        var targetId = registered.Value;
        var actorId = Guid.NewGuid();
        var audit = new CapturingAuditSink();

        var assigned = await RoleAssignment.AssignAsync(
            identity, audit, actorId, targetId, " finance ", "corr-success", "127.0.0.1", default);

        Assert.True(assigned.IsSuccess);
        var target = await users.GetByIdAsync(targetId);
        Assert.NotNull(target);
        Assert.Contains(Roles.Finance, target!.Roles);
        Assert.DoesNotContain("finance", target.Roles);
        var success = Assert.Single(audit.Events);
        Assert.Equal("admin.assign-role", success.Action);
        Assert.Equal("success", success.Outcome);
        Assert.Equal(actorId, success.ActorUserId);
        Assert.Equal(targetId, Guid.Parse(success.ResourceId!));
        Assert.Equal("corr-success", success.CorrelationId);

        audit.Events.Clear();
        var rejected = await RoleAssignment.AssignAsync(
            identity, audit, actorId, targetId, "SuperUser", "corr-failure", "10.0.0.1", default);

        Assert.True(rejected.IsFailure);
        Assert.Equal("role.invalid", rejected.Error.Code);
        var unchanged = await users.GetByIdAsync(targetId);
        Assert.DoesNotContain("SuperUser", unchanged!.Roles);
        var failure = Assert.Single(audit.Events);
        Assert.Equal("failure", failure.Outcome);
        Assert.Equal("corr-failure", failure.CorrelationId);
        Assert.Equal("10.0.0.1", failure.IpAddress);
    }

    private static IdentityService NewService(
        InMemoryUserRepository users,
        InMemorySessionStore sessions,
        InMemoryOneTimeTokenStore tokens,
        FakeClock clock)
    {
        var protector = new Base64SecretProtector();
        var outbox = new InMemoryEmailOutbox();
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

    private sealed class CapturingAuditSink : IAuditSink
    {
        public List<AuditEvent> Events { get; } = [];

        public Task WriteAsync(AuditEvent auditEvent, CancellationToken cancellationToken = default)
        {
            Events.Add(auditEvent);
            return Task.CompletedTask;
        }
    }
}
