using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Application;
using Velora.Identity.Api.Security;

namespace Velora.Identity.Api;

/// <summary>
/// Read-only access to the shared append-only audit log (ADR-019). Restricted to Finance/Support/Admin
/// with MFA; the write path is internal (security events + change interceptor), never exposed here.
/// </summary>
public static class AuditEndpoints
{
    public static IEndpointRouteBuilder MapAuditEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/audit")
            .WithTags("Audit")
            .RequireAuthorization(Policies.AuditLogRead);

        group.MapGet("/events", async (
            string? category,
            string? module,
            Guid? actorUserId,
            string? action,
            string? resource,
            DateTimeOffset? from,
            DateTimeOffset? to,
            int? page,
            int? pageSize,
            IAuditQuery query,
            CancellationToken ct) =>
        {
            var filter = new AuditQuery(
                category,
                module,
                actorUserId,
                action,
                resource,
                from,
                to,
                page ?? 1,
                pageSize ?? 50);

            var result = await query.SearchAsync(filter, ct);
            return Results.Ok(result);
        })
        .WithName("SearchAuditEvents")
        .Produces<PagedResult<AuditEventView>>();

        return app;
    }
}
