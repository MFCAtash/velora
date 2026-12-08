using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Api.Vehicles;

/// <summary>
/// Anonymous, append-only catalog engagement events (no PII, no query text, no secrets).
/// Recording is unsafe-verb + CSRF protected; summary exposes aggregate counts only.
/// </summary>
public static class EngagementEndpoints
{
    private const string Tag = "Catalog · Engagement";

    public static IEndpointRouteBuilder MapEngagementEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/engagement").WithTags(Tag);

        group.MapPost("/", async (RecordEngagementCommand command, RecordEngagementHandler handler, CancellationToken cancellationToken) =>
            {
                if (!RecordEngagementValidator.TryValidate(command, out var error))
                {
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["event"] = [error] });
                }

                var recorded = await handler.HandleAsync(command, cancellationToken);
                if (!recorded)
                {
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["event"] = ["engagement.rejected"] });
                }

                return Results.NoContent();
            })
            .WithName("RecordEngagement")
            .WithSummary("Records an anonymous allow-listed engagement event. Requires CSRF. No PII.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));   // CSRF on unsafe verbs

        group.MapGet("/summary", async (
                GetEngagementSummaryHandler handler,
                int days = 30,
                int topVehicles = 10,
                CancellationToken cancellationToken = default) =>
                TypedResults.Ok(await handler.HandleAsync(new GetEngagementSummaryQuery(days, topVehicles), cancellationToken)))
            .WithName("GetEngagementSummary")
            .WithSummary("Aggregate anonymous engagement counts by type + top vehicles. No PII.")
            .Produces<EngagementSummary>();

        return app;
    }
}
