using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Velora.BuildingBlocks.Application;
using Velora.Identity.Api.Security;
using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;

namespace Velora.UnitTests.Security;

/// <summary>
/// Guards the shared authorization contract consumed by Catalog/Commerce/Inventory endpoints:
/// role grants, multi-role union, and the anti-IDOR ownership rule (a null owner is never a bypass).
/// </summary>
public sealed class ResourceAuthorizationTests
{
    private static readonly AuthorizationService Matrix = new();

    [Theory]
    [InlineData(Roles.Customer, "Listing", "read", false)]
    [InlineData(Roles.SalesAgent, "Listing", "read", true)]
    [InlineData(Roles.SalesManager, "Listing", "publish", true)]
    [InlineData(Roles.Finance, "Price", "approve", true)]
    [InlineData(Roles.SalesAgent, "Price", "approve", false)]
    [InlineData(Roles.InventoryManager, "Reservation", "create", true)]
    [InlineData(Roles.InventoryManager, "Inspection", "record", true)]
    [InlineData(Roles.SalesManager, "Inspection", "record", false)]
    [InlineData(Roles.Customer, "Inspection", "record", false)]
    [InlineData(Roles.ContentEditor, "Catalog", "create", true)]
    [InlineData(Roles.Customer, "Catalog", "create", false)]
    // Phase 2: SalesManager no longer has the `*: read/update` wildcard.
    [InlineData(Roles.SalesManager, "Lead", "read", true)]
    [InlineData(Roles.SalesManager, "Price", "read", true)]
    [InlineData(Roles.SalesManager, "FeatureFlag", "read", false)]
    [InlineData(Roles.SalesManager, "FeatureFlag", "update", false)]
    [InlineData(Roles.SalesManager, "Outbox", "read", false)]
    [InlineData(Roles.SalesManager, "Media", "update", false)]
    [InlineData(Roles.SalesManager, "Catalog", "read", false)]
    [InlineData(Roles.SalesManager, "Catalog", "update", false)]
    [InlineData(Roles.SalesManager, "Payment", "read", false)]
    [InlineData(Roles.SalesManager, "Payment", "confirm", false)]
    [InlineData(Roles.SalesManager, "Content", "read", false)]
    [InlineData(Roles.SalesManager, "Verification", "read", false)]
    // Support: explicit Order:read, no quotation grants.
    [InlineData(Roles.Support, "Order", "read", true)]
    [InlineData(Roles.Support, "Order", "update", false)]
    [InlineData(Roles.Support, "Quotation", "read", false)]
    [InlineData(Roles.Support, "Quotation", "update", false)]
    [InlineData(Roles.Support, "Lead", "read", true)]
    [InlineData(Roles.Support, "Lead", "update", true)]
    // Least privilege: declared-only resources without an enforcing endpoint were removed.
    [InlineData(Roles.Customer, "Favorites", "read", false)]
    [InlineData(Roles.Customer, "Consent", "read", false)]
    [InlineData(Roles.Customer, "User", "read", false)]
    [InlineData(Roles.Customer, "Order", "request", false)]
    [InlineData(Roles.SalesManager, "Report", "read", false)]
    [InlineData(Roles.InventoryManager, "Inventory", "read", false)]
    [InlineData(Roles.InventoryManager, "Vehicle", "read", false)]
    [InlineData(Roles.ContentEditor, "Cms", "read", false)]
    [InlineData(Roles.DataReviewer, "Verification", "read", false)]
    [InlineData(Roles.ContentManager, "Cms", "read", false)]
    [InlineData(Roles.ContentManager, "Journal", "read", false)]
    [InlineData(Roles.Finance, "Refund", "read", false)]
    [InlineData(Roles.Finance, "Reconciliation", "read", false)]
    [InlineData(Roles.Finance, "Report", "read", false)]
    [InlineData(Roles.Support, "Kb", "read", false)]
    [InlineData(Roles.Support, "Dispute", "read", false)]
    // I-20 seller submissions: customer grants are owner-scoped (a null owner is denied, see the
    // dedicated owner-scoped test); only SalesManager/Admin may review; staff read as listed.
    [InlineData(Roles.Customer, "SellerSubmission", "create", false)]
    [InlineData(Roles.Customer, "SellerSubmission", "read", false)]
    [InlineData(Roles.Customer, "SellerSubmission", "withdraw", false)]
    [InlineData(Roles.Customer, "SellerSubmission", "review", false)]
    [InlineData(Roles.SalesAgent, "SellerSubmission", "read", true)]
    [InlineData(Roles.SalesAgent, "SellerSubmission", "create", false)]
    [InlineData(Roles.SalesAgent, "SellerSubmission", "review", false)]
    [InlineData(Roles.SalesManager, "SellerSubmission", "read", true)]
    [InlineData(Roles.SalesManager, "SellerSubmission", "review", true)]
    [InlineData(Roles.SalesManager, "SellerSubmission", "withdraw", false)]
    [InlineData(Roles.InventoryManager, "SellerSubmission", "read", true)]
    [InlineData(Roles.InventoryManager, "SellerSubmission", "review", false)]
    [InlineData(Roles.Support, "SellerSubmission", "read", true)]
    [InlineData(Roles.Support, "SellerSubmission", "review", false)]
    [InlineData(Roles.Finance, "SellerSubmission", "read", false)]
    [InlineData(Roles.ContentEditor, "SellerSubmission", "read", false)]
    [InlineData(Roles.Admin, "SellerSubmission", "review", true)]
    // Deliberate gaps: Support has no Payment or Catalog read grant; Finance has no Catalog grant.
    [InlineData(Roles.Support, "Payment", "read", false)]
    [InlineData(Roles.Support, "Catalog", "read", false)]
    [InlineData(Roles.Finance, "Catalog", "read", false)]
    public void Role_grants_match_the_permission_matrix(
        string role,
        string resource,
        string action,
        bool expected)
    {
        var authz = CreateAuthorization(role);

        Assert.Equal(expected, authz.CanAccess(resource, action));
    }

    [Fact]
    public void Anonymous_is_denied_every_module_resource()
    {
        var authz = CreateAuthorization();

        Assert.False(authz.CanAccess("Listing", "read"));
        Assert.False(authz.CanAccess("Catalog", "create"));
        Assert.False(authz.CanAccess("Reservation", "create"));
        Assert.False(authz.CanAccess("Price", "read"));
    }

    [Fact]
    public void Multi_role_principal_gets_the_union_not_the_first_role()
    {
        // Admin is deliberately not first: a fixed-order lookup used to return SalesAgent and deny.
        var authz = CreateAuthorization(Roles.SalesAgent, Roles.Admin);

        Assert.True(authz.CanAccess("Listing", "publish"));
        Assert.True(authz.CanAccess("Price", "approve"));
        Assert.True(authz.CanAccess("Catalog", "publish"));
    }

    [Fact]
    public void RequireAccess_throws_the_shared_forbidden_exception()
    {
        var authz = CreateAuthorization(Roles.Customer);

        var error = Assert.Throws<ForbiddenAccessException>(() => authz.RequireAccess("Price", "approve"));
        Assert.Contains("Price:approve", error.Message);
    }

    [Fact]
    public void Customer_may_access_only_its_own_object()
    {
        var owner = Guid.NewGuid();
        var other = Guid.NewGuid();

        Assert.True(Matrix.CanAccess(Roles.Customer, "Order", "read", owner, owner));
        Assert.False(Matrix.CanAccess(Roles.Customer, "Order", "read", owner, other));
        // A null owner must not become an ownership bypass for a customer.
        Assert.False(Matrix.CanAccess(Roles.Customer, "Order", "read", null, owner));
    }

    [Fact]
    public void Staff_with_the_permission_may_act_on_any_object()
    {
        Assert.True(Matrix.CanAccess(Roles.SalesManager, "Order", "read", Guid.NewGuid(), Guid.NewGuid()));
        Assert.True(Matrix.CanAccess(Roles.Admin, "Order", "delete", Guid.NewGuid(), Guid.NewGuid()));
    }

    [Fact]
    public void Customer_seller_submission_access_is_owner_scoped_only()
    {
        var owner = Guid.NewGuid();
        var other = Guid.NewGuid();

        Assert.True(Matrix.CanAccess(Roles.Customer, "SellerSubmission", "create", owner, owner));
        Assert.True(Matrix.CanAccess(Roles.Customer, "SellerSubmission", "read", owner, owner));
        Assert.True(Matrix.CanAccess(Roles.Customer, "SellerSubmission", "withdraw", owner, owner));
        Assert.False(Matrix.CanAccess(Roles.Customer, "SellerSubmission", "read", other, owner));
        Assert.False(Matrix.CanAccess(Roles.Customer, "SellerSubmission", "withdraw", other, owner));
        Assert.False(Matrix.CanAccess(Roles.Customer, "SellerSubmission", "read", null, owner));
    }

    [Fact]
    public void Only_review_capable_staff_may_decide_seller_submissions()
    {
        var owner = Guid.NewGuid();
        var reviewer = Guid.NewGuid();

        Assert.True(Matrix.CanAccess(Roles.SalesManager, "SellerSubmission", "review", owner, reviewer));
        Assert.True(Matrix.CanAccess(Roles.Admin, "SellerSubmission", "review", owner, reviewer));
        Assert.False(Matrix.CanAccess(Roles.SalesAgent, "SellerSubmission", "review", owner, reviewer));
        Assert.False(Matrix.CanAccess(Roles.Support, "SellerSubmission", "review", owner, reviewer));
        Assert.False(Matrix.CanAccess(Roles.InventoryManager, "SellerSubmission", "review", owner, reviewer));
        Assert.True(Matrix.CanAccess(Roles.SalesAgent, "SellerSubmission", "read", owner, reviewer));
    }

    private static ObjectLevelAuthorization CreateAuthorization(params string[] roles)
    {
        var context = new DefaultHttpContext();
        if (roles.Length > 0)
        {
            context.User = Principal(roles);
        }

        return new ObjectLevelAuthorization(Matrix, new HttpContextAccessor { HttpContext = context });
    }

    private static ClaimsPrincipal Principal(params string[] roles)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, Guid.NewGuid().ToString()),
            new(ClaimTypes.Name, "test@example.com"),
        };
        claims.AddRange(roles.Select(role => new Claim(ClaimTypes.Role, role)));
        return new ClaimsPrincipal(new ClaimsIdentity(claims, "test"));
    }
}
