using System.Globalization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Velora.Identity.Api.Security;
using Velora.Identity.Domain;

namespace Velora.UnitTests.Security;

public sealed class StepUpAuthorizationTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 26, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public async Task Fresh_mfa_login_satisfies_step_up()
    {
        var principal = Principal(Roles.Admin, amr: SecurityClaims.AmrMfa, stepUpAt: Now.AddMinutes(-5));

        Assert.True(await EvaluateAsync(principal));
    }

    [Fact]
    public async Task Stale_step_up_claim_is_rejected_even_though_cookie_is_valid()
    {
        var principal = Principal(Roles.Admin, amr: SecurityClaims.AmrMfa, stepUpAt: Now.AddMinutes(-16));

        Assert.False(await EvaluateAsync(principal));
    }

    [Fact]
    public async Task Missing_step_up_timestamp_is_rejected()
    {
        var principal = Principal(Roles.Admin, amr: SecurityClaims.AmrMfa, stepUpAt: null);

        Assert.False(await EvaluateAsync(principal));
    }

    [Fact]
    public async Task Missing_mfa_amr_is_rejected()
    {
        var principal = Principal(Roles.Admin, amr: null, stepUpAt: Now.AddMinutes(-1));

        Assert.False(await EvaluateAsync(principal));
    }

    [Fact]
    public async Task Future_timestamp_beyond_clock_skew_is_rejected()
    {
        var principal = Principal(Roles.Admin, amr: SecurityClaims.AmrMfa, stepUpAt: Now.AddMinutes(5));

        Assert.False(await EvaluateAsync(principal));
    }

    private static async Task<bool> EvaluateAsync(ClaimsPrincipal principal)
    {
        var requirement = new StepUpRequirement();
        var context = new AuthorizationHandlerContext([requirement], principal, resource: null);
        var handler = new StepUpAuthorizationHandler(
            new FixedTimeProvider(Now),
            Options.Create(new StepUpOptions { MaxAge = TimeSpan.FromMinutes(15) }));

        await handler.HandleAsync(context);
        return context.HasSucceeded;
    }

    private static ClaimsPrincipal Principal(string role, string? amr, DateTimeOffset? stepUpAt)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Name, "admin@example.com"),
            new(ClaimTypes.Role, role),
        };
        if (amr is not null) claims.Add(new Claim(SecurityClaims.Amr, amr));
        if (stepUpAt is { } at)
        {
            claims.Add(new Claim(SecurityClaims.StepUpAt, at.ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture)));
        }

        return new ClaimsPrincipal(new ClaimsIdentity(claims, "test"));
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
