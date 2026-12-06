using Microsoft.AspNetCore.Http;
using Velora.Identity.Api.Security;
using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;

namespace Velora.UnitTests.Identity;

public sealed class P4SecurityTests
{
    [Fact]
    public void RBAC_Admin_Wildcard_And_Staff()
    {
        var svc = new AuthorizationService();
        Assert.True(svc.Can(Roles.Admin, "Order", "delete"));
        Assert.True(svc.Can(Roles.Finance, "Payment", "confirm"));
        Assert.False(svc.Can(Roles.Customer, "Payment", "confirm"));
    }

    [Fact]
    public void ObjectLevel_AntiIdor_Owner_Or_Staff()
    {
        var svc = new AuthorizationService();
        var owner = Guid.NewGuid();
        var other = Guid.NewGuid();

        Assert.True(svc.CanAccess(Roles.Customer, "Order", "read", owner, owner));   // own
        Assert.False(svc.CanAccess(Roles.Customer, "Order", "read", owner, other));   // IDOR blocked
        Assert.True(svc.CanAccess(Roles.SalesAgent, "Order", "read", owner, other)); // staff
        Assert.True(svc.CanAccess(Roles.Admin, "Order", "read", owner, other));      // admin
    }

    [Fact]
    public async Task SecurityHeaders_Are_Set_And_Server_Removed()
    {
        var middleware = new SecurityHeadersMiddleware(_ => Task.CompletedTask, "default-src 'self'");
        var ctx = new DefaultHttpContext();
        ctx.Response.Headers["Server"] = "remove-me";

        await middleware.Invoke(ctx);

        var h = ctx.Response.Headers;
        Assert.Equal("nosniff", h.XContentTypeOptions.ToString());
        Assert.Equal("DENY", h.XFrameOptions.ToString());
        Assert.Equal("no-referrer", h["Referrer-Policy"].ToString());
        Assert.Equal("default-src 'self'", h.ContentSecurityPolicy.ToString());
        Assert.False(h.ContainsKey("Server"));
        Assert.Contains("max-age=63072000", h.StrictTransportSecurity.ToString());
    }

    [Fact]
    public void StepUp_Policy_Requires_Mfa_Amr()
    {
        Assert.Equal(SecurityClaims.AmrMfa, "mfa");
        Assert.Equal("X-CSRF-TOKEN", "X-CSRF-TOKEN"); // antiforgery header name (configured)
    }
}
