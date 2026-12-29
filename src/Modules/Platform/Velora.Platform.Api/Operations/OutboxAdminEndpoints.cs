using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;

namespace Velora.Platform.Api.Operations;

/// <summary>
/// Staff outbox operations (F5B, item 108): stats, dead-letter inspection, controlled replay and a
/// manual retention purge. Every mutation is audited. Payloads are only returned to authorized staff.
/// </summary>
public static class OutboxAdminEndpoints
{
    private const string Tag = "Platform — Outbox";
    private const string ModuleName = "Platform";

    public static IEndpointRouteBuilder MapOutboxAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/outbox")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapGet("/stats", async (
                HttpContext http,
                IOutboxAdminStore store,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Outbox", "read");
                http.Response.Headers.CacheControl = "no-store";
                var stats = await store.GetStatsAsync(cancellationToken);
                return Results.Ok(stats);
            })
            .RequireAuthorization()
            .WithName("GetOutboxStats")
            .WithSummary("Outbox counts and oldest pending age for operations.")
            .Produces<OutboxStats>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/dead-letters", async (
                HttpContext http,
                int? take,
                IOutboxAdminStore store,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Outbox", "read");
                http.Response.Headers.CacheControl = "no-store";
                var rows = await store.ListDeadLettersAsync(take ?? 50, cancellationToken);
                return Results.Ok(rows);
            })
            .RequireAuthorization()
            .WithName("ListOutboxDeadLetters")
            .WithSummary("Newest dead-lettered outbox rows (authorized staff only).")
            .Produces<IReadOnlyList<OutboxMessageView>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/deferred", async (
                HttpContext http,
                int? take,
                IOutboxAdminStore store,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Outbox", "read");
                http.Response.Headers.CacheControl = "no-store";
                var rows = await store.ListDeferredAsync(take ?? 50, cancellationToken);
                return Results.Ok(rows);
            })
            .RequireAuthorization()
            .WithName("ListOutboxDeferred")
            .WithSummary("Pending outbox rows with delayed delivery (authorized staff only).")
            .Produces<IReadOnlyList<OutboxMessageView>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/{id:guid}", async (
                Guid id,
                HttpContext http,
                IOutboxAdminStore store,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Outbox", "read");
                http.Response.Headers.CacheControl = "no-store";
                var row = await store.GetAsync(id, cancellationToken);
                return row is null
                    ? ApiResultExtensions.Problem(Error.NotFound("outbox.not_found", "Outbox message was not found."))
                    : Results.Ok(row);
            })
            .RequireAuthorization()
            .WithName("GetOutboxMessage")
            .WithSummary("Inspect one outbox row (authorized staff only).")
            .Produces<OutboxMessageView>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/{id:guid}/replay", async Task<IResult> (
                Guid id,
                HttpContext http,
                IOutboxAdminStore store,
                IClock clock,
                IAuditRecorder audit,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Outbox", "replay");
                var existing = await store.GetAsync(id, cancellationToken);
                if (existing is null)
                {
                    return ApiResultExtensions.Problem(Error.NotFound("outbox.not_found", "Outbox message was not found."));
                }

                if (existing.DeadLetteredAt is null)
                {
                    return ApiResultExtensions.Problem(Error.Conflict(
                        "outbox.not_dead_letter",
                        "Only dead-lettered outbox rows can be replayed."));
                }

                var replayed = await store.ReplayAsync(id, clock.UtcNow, cancellationToken);
                if (!replayed)
                {
                    // Another operator replayed it between the read and the conditional update.
                    return ApiResultExtensions.Problem(Error.Conflict(
                        "outbox.replay_conflict",
                        "The outbox row was no longer dead-lettered when replay was attempted."));
                }

                await AuditAsync(audit, http, "outbox.replay", id.ToString(), cancellationToken);
                return Results.Ok(new OutboxReplayResponse(id, Replayed: true));
            })
            .RequireAuthorization()
            .WithName("ReplayOutboxDeadLetter")
            .WithSummary("Returns a dead-lettered outbox row to pending with a fresh retry budget.")
            .Produces<OutboxReplayResponse>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/purge", async Task<IResult> (
                PurgeOutboxRequest? request,
                HttpContext http,
                IOutboxAdminStore store,
                IClock clock,
                IConfiguration configuration,
                IAuditRecorder audit,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Outbox", "purge");
                var options = OutboxRetentionHostedService.ReadOptions(configuration.GetSection("Outbox:Retention"));
                var now = clock.UtcNow;

                // Manual purge may narrow the window (explicit cut-offs) but never widen past the
                // configured retention policy: omitting a cut-off uses the retention default, and an
                // explicit cut-off later than "now" is rejected.
                var processedBefore = request?.ProcessedBefore ?? now.AddDays(-options.ProcessedRetentionDays);
                var deadLetteredBefore = request?.DeadLetteredBefore ?? now.AddDays(-options.DeadLetterRetentionDays);
                if (processedBefore > now || deadLetteredBefore > now)
                {
                    return ApiResultExtensions.Problem(Error.Validation(
                        "outbox.purge.cutoff_invalid",
                        "Purge cut-offs must not be in the future."));
                }

                var batchSize = Math.Clamp(request?.BatchSize ?? options.BatchSize, 1, 5000);
                var result = await store.PurgeAsync(processedBefore, deadLetteredBefore, batchSize, cancellationToken);
                await AuditAsync(audit, http, "outbox.purge", "retention", cancellationToken);
                return Results.Ok(result);
            })
            .RequireAuthorization()
            .WithName("PurgeOutbox")
            .WithSummary("Purges processed/dead-lettered outbox rows older than the retention policy (bounded batch).")
            .Produces<OutboxPurgeResult>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        return app;
    }

    private static Task AuditAsync(
        IAuditRecorder audit,
        HttpContext http,
        string action,
        string resourceId,
        CancellationToken cancellationToken)
    {
        Guid? userId = Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsed)
            ? parsed
            : null;
        var actor = http.User.Identity?.Name ?? userId?.ToString();
        var record = new AuditRecord(
            AuditCategories.Security,
            ModuleName,
            action,
            "Outbox",
            resourceId,
            "success",
            userId,
            actor,
            http.TraceIdentifier,
            http.Connection.RemoteIpAddress?.ToString());
        return audit.RecordAsync(record, cancellationToken);
    }
}

public sealed record PurgeOutboxRequest(
    DateTimeOffset? ProcessedBefore,
    DateTimeOffset? DeadLetteredBefore,
    int? BatchSize);

public sealed record OutboxReplayResponse(Guid Id, bool Replayed);
