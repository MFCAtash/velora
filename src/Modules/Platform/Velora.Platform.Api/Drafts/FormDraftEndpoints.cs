using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Platform.Application.Drafts;

namespace Velora.Platform.Api.Drafts;

/// <summary>Strong ETag for a draft row; the revision is the optimistic concurrency token.</summary>
public static class FormDraftETags
{
    public static string For(FormDraftDto dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        return Preconditions.StrongETag($"form-draft:{dto.Key}:{dto.Revision}");
    }
}

public static class FormDraftEndpoints
{
    private const string Tag = "Platform - Form Drafts";

    public static IEndpointRouteBuilder MapFormDraftEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/drafts")
            .WithTags(Tag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapGet("/{key}", async (
                string key,
                HttpContext http,
                GetFormDraftHandler handler,
                CancellationToken cancellationToken) =>
            {
                http.Response.Headers.CacheControl = "no-store";
                var ownerResult = ResolveOwner(http);
                if (ownerResult.IsFailure)
                {
                    return ApiResultExtensions.Problem(ownerResult.Error);
                }

                var result = await handler.HandleAsync(
                    new GetFormDraftQuery(ownerResult.Value, key),
                    cancellationToken);
                if (result.IsFailure)
                {
                    return ApiResultExtensions.Problem(result.Error);
                }

                http.Response.Headers.ETag = FormDraftETags.For(result.Value);
                return Results.Ok(result.Value);
            })
            .RequireAuthorization()
            .WithName("GetFormDraft")
            .WithSummary("Loads the signed-in user's server draft with its strong ETag.")
            .Produces<FormDraftDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPut("/{key}", async Task<IResult> (
                string key,
                SaveFormDraftRequest request,
                HttpContext http,
                GetFormDraftHandler getHandler,
                SaveFormDraftHandler saveHandler,
                CancellationToken cancellationToken) =>
            {
                http.Response.Headers.CacheControl = "no-store";
                var ownerResult = ResolveOwner(http);
                if (ownerResult.IsFailure)
                {
                    return ApiResultExtensions.Problem(ownerResult.Error);
                }

                var current = await getHandler.HandleAsync(
                    new GetFormDraftQuery(ownerResult.Value, key),
                    cancellationToken);
                int? expectedRevision = null;

                if (current.IsSuccess)
                {
                    var outcome = Preconditions.EvaluateIfMatch(http.Request, FormDraftETags.For(current.Value));
                    if (outcome == PreconditionOutcome.Missing)
                    {
                        return Preconditions.PreconditionRequired();
                    }

                    if (outcome == PreconditionOutcome.Mismatch)
                    {
                        return Preconditions.PreconditionFailed();
                    }

                    expectedRevision = current.Value.Revision;
                }
                else if (current.Error.Type == ErrorType.NotFound)
                {
                    if (!string.IsNullOrWhiteSpace(http.Request.Headers.IfMatch.ToString()))
                    {
                        return Preconditions.PreconditionFailed();
                    }
                }
                else
                {
                    return ApiResultExtensions.Problem(current.Error);
                }

                var result = await saveHandler.HandleAsync(
                    new SaveFormDraftCommand(
                        ownerResult.Value,
                        key,
                        request.SchemaVersion,
                        request.Data,
                        expectedRevision),
                    cancellationToken);
                if (result.IsFailure)
                {
                    return result.Error.Code == "form_draft.version_conflict"
                        ? Preconditions.PreconditionFailed("precondition.failed", result.Error.Message)
                        : ApiResultExtensions.Problem(result.Error);
                }

                var draft = result.Value.Draft;
                http.Response.Headers.ETag = FormDraftETags.For(draft);
                return result.Value.Created
                    ? Results.Created($"/api/v1/platform/drafts/{Uri.EscapeDataString(draft.Key)}", draft)
                    : Results.Ok(draft);
            })
            .RequireAuthorization()
            .WithName("SaveFormDraft")
            .WithSummary("Creates or updates the signed-in user's draft. Updates require If-Match with the current ETag (412/428).")
            .Produces<FormDraftDto>(StatusCodes.Status200OK)
            .Produces<FormDraftDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapDelete("/{key}", async (
                string key,
                HttpContext http,
                GetFormDraftHandler getHandler,
                DeleteFormDraftHandler deleteHandler,
                CancellationToken cancellationToken) =>
            {
                http.Response.Headers.CacheControl = "no-store";
                var ownerResult = ResolveOwner(http);
                if (ownerResult.IsFailure)
                {
                    return ApiResultExtensions.Problem(ownerResult.Error);
                }

                int? expectedRevision = null;
                var current = await getHandler.HandleAsync(
                    new GetFormDraftQuery(ownerResult.Value, key),
                    cancellationToken);
                if (current.IsSuccess)
                {
                    if (!string.IsNullOrWhiteSpace(http.Request.Headers.IfMatch.ToString()))
                    {
                        var outcome = Preconditions.EvaluateIfMatch(http.Request, FormDraftETags.For(current.Value));
                        if (outcome == PreconditionOutcome.Mismatch)
                        {
                            return Preconditions.PreconditionFailed();
                        }
                    }

                    expectedRevision = current.Value.Revision;
                }
                else if (current.Error.Type != ErrorType.NotFound)
                {
                    return ApiResultExtensions.Problem(current.Error);
                }

                var result = await deleteHandler.HandleAsync(
                    new DeleteFormDraftCommand(ownerResult.Value, key, expectedRevision),
                    cancellationToken);
                return result.IsFailure
                    ? ApiResultExtensions.Problem(result.Error)
                    : Results.NoContent();
            })
            .RequireAuthorization()
            .WithName("DeleteFormDraft")
            .WithSummary("Deletes the signed-in user's draft (idempotent).")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed);

        return app;
    }

    private static Result<Guid> ResolveOwner(HttpContext http)
    {
        if (Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
            && userId != Guid.Empty)
        {
            return Result.Success(userId);
        }

        return Result.Failure<Guid>(Error.Unauthorized(
            "auth.unauthenticated",
            "Sign in to access server drafts."));
    }
}

public sealed record SaveFormDraftRequest(int SchemaVersion, JsonElement Data);
