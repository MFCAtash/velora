using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Velora.BuildingBlocks.Application;
using Velora.Identity.Application;
using Velora.Identity.Domain;

namespace Velora.Identity.Api.Security;

/// <summary>
/// Object-level authorization (anti-IDOR, §16/§34.4). Owner OR staff/manager OR explicit grant.
/// Wraps <see cref="IAuthorizationService"/> + current user. Never trusts route ids alone.
/// </summary>
public sealed class ObjectLevelAuthorization(
    IAuthorizationService authorization,
    IHttpContextAccessor accessor) : IResourceAuthorization
{
    public bool CanAccess(string resource, string action, Guid? ownerId = null)
    {
        var principal = accessor.HttpContext?.User;
        var userId = Guid.TryParse(principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var parsed)
            ? parsed
            : (Guid?)null;

        // Evaluate every role: a multi-role principal must get the union of its grants, not the
        // first role in a fixed order (which could silently deny an Admin who is also a SalesAgent).
        var roles = principal?.FindAll(ClaimTypes.Role).Select(claim => claim.Value).ToArray() ?? [];
        if (roles.Length == 0)
        {
            roles = [Roles.Customer];
        }

        return roles.Any(role => authorization.CanAccess(role, resource, action, ownerId, userId));
    }

    public bool IsInRole(string role)
    {
        var principal = accessor.HttpContext?.User;
        return principal?.IsInRole(role) == true
            || (principal?.FindAll(ClaimTypes.Role).Any(claim => string.Equals(claim.Value, role, StringComparison.OrdinalIgnoreCase)) ?? false);
    }

    public void RequireAccess(string resource, string action, Guid? ownerId = null)
    {
        if (!CanAccess(resource, action, ownerId))
        {
            throw new ForbiddenAccessException($"Access to {resource}:{action} denied.");
        }
    }
}

/// <summary><see cref="ICurrentUser"/> backed by ASP.NET Core <see cref="ClaimsPrincipal"/>.</summary>
public sealed class HttpContextCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public Guid? UserId
    {
        get
        {
            var id = Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(id, out var g) ? g : null;
        }
    }

    public string? Email => Principal?.FindFirstValue(ClaimTypes.Email);

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;
}
