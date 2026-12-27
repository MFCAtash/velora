using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Platform.Application.FeatureFlags;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Api.FeatureFlags;

/// <summary>Strong ETag for feature flag resources; the version token is the concurrency guard.</summary>
public static class FeatureFlagETags
{
    public static string For(FeatureFlagDto dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        return Preconditions.StrongETag($"feature-flag:{dto.Key}:{dto.Environment}:{dto.Version}");
    }
}

public static class FeatureFlagEndpoints
{
    private const string Tag = "Platform — Feature Flags";

    public static IEndpointRouteBuilder MapFeatureFlagEndpoints(this IEndpointRouteBuilder app)
    {
        var publicGroup = app.MapGroup("/api/v1/platform/feature-flags").WithTags(Tag);

        publicGroup.MapGet("/", async (
                HttpContext http,
                GetPublicFeatureFlagsHandler handler,
                IConfiguration configuration,
                CancellationToken cancellationToken) =>
            {
                var environment = ResolveEnvironment(http, configuration);
                var userId = TryGetUserId(http.User);
                var roles = http.User.FindAll(ClaimTypes.Role).Select(claim => claim.Value).ToArray();
                var result = await handler.HandleAsync(
                    new GetPublicFeatureFlagsQuery(environment, userId, roles),
                    cancellationToken);
                if (result.IsFailure)
                {
                    return ApiResultExtensions.Problem(result.Error);
                }

                // Short, per-caller cache only: the payload is evaluated for roles/rollout and must
                // never be stored in a shared cache.
                http.Response.Headers.CacheControl = "private, max-age=15";
                return Results.Ok(result.Value);
            })
            .AllowAnonymous()
            .WithName("GetPublicFeatureFlags")
            .WithSummary("Public feature flags (allowlisted keys only, evaluated for the caller).")
            .Produces<PublicFeatureFlagsDto>();

        var adminGroup = app.MapGroup("/api/v1/platform/admin/feature-flags")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        adminGroup.MapGet("/", async (
                HttpContext http,
                string? environment,
                ListFeatureFlagsHandler handler,
                IConfiguration configuration,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("FeatureFlag", "read");
                var effectiveEnvironment = string.IsNullOrWhiteSpace(environment)
                    ? ResolveEnvironment(http, configuration)
                    : environment;
                http.Response.Headers.CacheControl = "no-store";
                var result = await handler.HandleAsync(new ListFeatureFlagsQuery(effectiveEnvironment), cancellationToken);
                return result.IsSuccess
                    ? Results.Ok(result.Value)
                    : ApiResultExtensions.Problem(result.Error);
            })
            .RequireAuthorization()
            .WithName("ListFeatureFlags")
            .WithSummary("List feature flags for an environment (staff).")
            .Produces<IReadOnlyList<FeatureFlagDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        adminGroup.MapGet("/{key}", async (
                string key,
                HttpContext http,
                string? environment,
                GetFeatureFlagHandler handler,
                IConfiguration configuration,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("FeatureFlag", "read");
                var effectiveEnvironment = string.IsNullOrWhiteSpace(environment)
                    ? ResolveEnvironment(http, configuration)
                    : environment;
                var result = await handler.HandleAsync(new GetFeatureFlagQuery(key, effectiveEnvironment), cancellationToken);
                if (result.IsFailure)
                {
                    return ApiResultExtensions.Problem(result.Error);
                }

                http.Response.Headers.ETag = FeatureFlagETags.For(result.Value);
                http.Response.Headers.CacheControl = "no-store";
                return Results.Ok(result.Value);
            })
            .RequireAuthorization()
            .WithName("GetFeatureFlag")
            .WithSummary("Get one feature flag with its strong ETag (staff).")
            .Produces<FeatureFlagDto>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        adminGroup.MapPut("/{key}", async Task<IResult> (
                string key,
                UpdateFeatureFlagRequest request,
                HttpContext http,
                string? environment,
                GetFeatureFlagHandler getHandler,
                UpdateFeatureFlagHandler updateHandler,
                IConfiguration configuration,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("FeatureFlag", "update");
                // Public visibility is a code-owned allowlist: unknown and private 6C keys are not
                // addressable from the admin API at all (no create-by-PUT path).
                if (!FeatureFlagCatalog.IsPubliclyAllowlisted(FeatureFlag.NormalizeKey(key)))
                {
                    return ApiResultExtensions.Problem(Error.NotFound("feature_flag.not_found", "Feature flag was not found."));
                }

                var effectiveEnvironment = string.IsNullOrWhiteSpace(environment)
                    ? ResolveEnvironment(http, configuration)
                    : environment;

                var current = await getHandler.HandleAsync(new GetFeatureFlagQuery(key, effectiveEnvironment), cancellationToken);
                var isCreate = false;
                int? expectedVersion = null;

                if (current.IsSuccess)
                {
                    var outcome = Preconditions.EvaluateIfMatch(http.Request, FeatureFlagETags.For(current.Value));
                    if (outcome == PreconditionOutcome.Missing)
                    {
                        return Preconditions.PreconditionRequired();
                    }

                    if (outcome == PreconditionOutcome.Mismatch)
                    {
                        return Preconditions.PreconditionFailed();
                    }

                    expectedVersion = current.Value.Version;
                }
                else if (current.Error.Type == ErrorType.NotFound)
                {
                    isCreate = true;
                    if (!string.IsNullOrWhiteSpace(http.Request.Headers.IfMatch.ToString()))
                    {
                        // Creating a flag must not carry an If-Match against a non-existent row.
                        return Preconditions.PreconditionFailed();
                    }
                }
                else
                {
                    return ApiResultExtensions.Problem(current.Error);
                }

                var actor = http.User.Identity?.Name
                    ?? http.User.FindFirstValue(ClaimTypes.NameIdentifier)
                    ?? "unknown";

                var result = await updateHandler.HandleAsync(
                    new UpdateFeatureFlagCommand(
                        key,
                        effectiveEnvironment,
                        request.Enabled,
                        request.RolloutPercentage,
                        request.AllowedRoles,
                        request.KillSwitch,
                        request.Description,
                        expectedVersion,
                        actor),
                    cancellationToken);
                if (result.IsFailure)
                {
                    return ApiResultExtensions.Problem(result.Error);
                }

                http.Response.Headers.ETag = FeatureFlagETags.For(result.Value);
                http.Response.Headers.CacheControl = "no-store";
                return isCreate
                    ? Results.Created(
                        $"/api/v1/platform/admin/feature-flags/{Uri.EscapeDataString(result.Value.Key)}?environment={Uri.EscapeDataString(result.Value.Environment)}",
                        result.Value)
                    : Results.Ok(result.Value);
            })
            .RequireAuthorization()
            .WithName("UpdateFeatureFlag")
            .WithSummary("Create or update a feature flag. Updates require If-Match with the current ETag (412/428 on mismatch/missing).")
            .Produces<FeatureFlagDto>(StatusCodes.Status200OK)
            .Produces<FeatureFlagDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        return app;
    }

    private static string ResolveEnvironment(HttpContext http, IConfiguration configuration) =>
        PlatformEnvironment.Resolve(
            configuration[PlatformEnvironment.ConfigurationKey],
            http.RequestServices.GetService<IHostEnvironment>()?.EnvironmentName);

    private static Guid? TryGetUserId(ClaimsPrincipal principal) =>
        Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) ? userId : null;
}

public sealed record UpdateFeatureFlagRequest(
    bool Enabled,
    int RolloutPercentage,
    IReadOnlyList<string>? AllowedRoles,
    bool KillSwitch,
    string? Description);
