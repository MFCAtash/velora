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
    IHttpContextAccessor accessor)
{
    public bool CanAccess(string resource, string action, Guid? ownerId)
    {
        var principal = accessor.HttpContext?.User;
        var userId = Guid.TryParse(principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var g) ? g : (Guid?)null;
        var role = Roles.Staff.FirstOrDefault(r => principal?.IsInRole(r) == true) ?? Roles.Customer;
        return authorization.CanAccess(role, resource, action, ownerId, userId);
    }

    public bool RequireAccess(string resource, string action, Guid? ownerId)
    {
        if (!CanAccess(resource, action, ownerId))
        {
            throw new ForbiddenException($"Access to {resource}:{action} denied.");
        }

        return true;
    }
}

/// <summary>Thrown when object-level authorization fails; mapped to 403.</summary>
public sealed class ForbiddenException(string message) : Exception(message);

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
