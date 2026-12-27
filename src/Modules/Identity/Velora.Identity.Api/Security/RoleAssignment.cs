using Velora.BuildingBlocks.Domain;
using Velora.Identity.Application;

namespace Velora.Identity.Api.Security;

/// <summary>
/// Shared admin role-assignment operation used by the Identity API and the Admin BFF:
/// canonical-role validation happens in the domain, and the real actor/outcome is audited.
/// </summary>
public static class RoleAssignment
{
    public const string Action = "admin.assign-role";

    public static async Task<Result> AssignAsync(
        IIdentityService identity,
        IAuditSink audit,
        Guid? actorUserId,
        Guid targetUserId,
        string? role,
        string? correlationId,
        string? ipAddress,
        CancellationToken cancellationToken)
    {
        var result = await identity.AssignRoleAsync(targetUserId, role ?? string.Empty, cancellationToken);
        await audit.WriteAsync(
            new AuditEvent(
                DateTimeOffset.UtcNow,
                actorUserId,
                Action,
                "User",
                targetUserId.ToString(),
                result.IsSuccess ? "success" : "failure",
                correlationId,
                ipAddress),
            cancellationToken);
        return result;
    }
}
