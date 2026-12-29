using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.SellerSubmissions;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Api.SellerSubmissions;

/// <summary>
/// I-20 seller listing assistant backend: owner-scoped staging/upload, submission and withdraw
/// endpoints, plus the staff review queue with explicit optimistic concurrency (ETag/If-Match).
/// Approval is a review outcome only and never creates or publishes a public listing (ADR-006).
/// </summary>
public static class SellerSubmissionsEndpoints
{
    private const string OwnerTag = "Commerce - Seller submissions";
    private const string StaffTag = "Commerce - Seller review";

    public sealed record SellerSubmissionReasonRequest(string? Reason);

    public static IEndpointRouteBuilder MapSellerSubmissionEndpoints(this IEndpointRouteBuilder app)
    {
        MapOwnerEndpoints(app);
        MapStaffEndpoints(app);
        return app;
    }

    private static void MapOwnerEndpoints(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/seller")
            .WithTags(OwnerTag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .AddEndpointFilter<NoStoreFilter>();

        group.MapPost("/photos", async Task<IResult> (
                IFormFile file,
                UploadSellerPhotoHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "create", ownerUserId);

                if (file.Length <= 0 || file.Length > SellerPhotoLimits.MaxUploadBytes)
                {
                    return TypedResults.Problem(VeloraProblems.Build(
                        StatusCodes.Status400BadRequest,
                        "seller_submission.photo.too_large",
                        "The photo must be 10 MB or smaller.",
                        exposeInternalDetail: false));
                }

                byte[] bytes;
                await using (var stream = file.OpenReadStream())
                {
                    using var memory = new MemoryStream();
                    var buffer = new byte[81920];
                    var limit = SellerPhotoLimits.MaxUploadBytes + 1;
                    int read;
                    while ((read = await stream.ReadAsync(buffer, cancellationToken)) > 0)
                    {
                        if (memory.Length + read > limit)
                        {
                            return TypedResults.Problem(VeloraProblems.Build(
                                StatusCodes.Status400BadRequest,
                                "seller_submission.photo.too_large",
                                "The photo must be 10 MB or smaller.",
                                exposeInternalDetail: false));
                        }

                        await memory.WriteAsync(buffer.AsMemory(0, read), cancellationToken);
                    }

                    bytes = memory.ToArray();
                }

                var result = await handler.HandleAsync(
                    new UploadSellerPhotoCommand(ownerUserId, bytes, file.FileName),
                    cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("UploadSellerPhoto")
            .WithSummary("Uploads one seller photo into private storage (JPEG/PNG/WebP, EXIF stripped, max 10 MB).")
            .Accepts<IFormFile>("multipart/form-data")
            .Produces<SellerPhotoUploadDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/submissions", async Task<IResult> (
                CreateSellerSubmissionCommand command,
                CreateSellerSubmissionHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "create", ownerUserId);

                // Never trust a body-supplied owner: the submission belongs to the caller.
                var result = await handler.HandleAsync(
                    command with { OwnerUserId = ownerUserId },
                    cancellationToken);
                return result.ToCreatedResult(dto => $"/api/v1/commerce/seller/submissions/{dto.Id}");
            })
            .AddEndpointFilter<ValidationFilter<CreateSellerSubmissionCommand>>()
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CreateSellerSubmission")
            .WithSummary("Submits a seller offer (with staged photos) to the staff review queue. Never publishes a listing.")
            .Produces<SellerSubmissionDto>(StatusCodes.Status201Created)
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/submissions", async Task<IResult> (
                ListSellerSubmissionsHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                int page = 1,
                int pageSize = 20,
                CancellationToken cancellationToken = default) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "read", ownerUserId);

                var result = await handler.HandleAsync(
                    new ListMySellerSubmissionsQuery(ownerUserId, page, pageSize),
                    cancellationToken);
                return result.ToHttpResult(paged => TypedResults.Ok(paged));
            })
            .RequireAuthorization()
            .WithName("ListMySellerSubmissions")
            .WithSummary("Lists the caller's own seller submissions.")
            .Produces<PagedResult<SellerSubmissionSummaryDto>>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/submissions/{id:guid}", async Task<IResult> (
                Guid id,
                HttpContext httpContext,
                GetSellerSubmissionHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "read", currentUser.UserId);
                var isStaff = authorization.CanAccess("SellerSubmission", "read");
                var result = await handler.HandleAsync(
                    new GetSellerSubmissionQuery(id, currentUser.UserId, isStaff),
                    cancellationToken);
                return OkDetailWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .WithName("GetSellerSubmission")
            .WithSummary("Returns one of the caller's submissions (staff with read access may also view it).")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/submissions/{id:guid}/withdraw", async Task<IResult> (
                Guid id,
                HttpContext httpContext,
                WithdrawSellerSubmissionHandler handler,
                ISellerSubmissionRepository repository,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "withdraw", ownerUserId);
                var precondition = await EvaluateOwnerIfMatchAsync(id, ownerUserId, httpContext, repository, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(
                    new WithdrawSellerSubmissionCommand(id, ownerUserId),
                    cancellationToken);
                return OkWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("WithdrawSellerSubmission")
            .WithSummary("Withdraws the caller's own submission before a final staff decision (If-Match required).")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapGet("/submissions/{id:guid}/photos/{photoId:guid}", async Task<IResult> (
                Guid id,
                Guid photoId,
                GetSellerSubmissionPhotoHandler handler,
                ISellerPhotoStore store,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "read", currentUser.UserId);
                var isStaff = authorization.CanAccess("SellerSubmission", "read");
                var result = await handler.HandleAsync(
                    new GetSellerSubmissionPhotoQuery(id, photoId, currentUser.UserId, isStaff),
                    cancellationToken);
                return await PhotoResultAsync(result, store, cancellationToken);
            })
            .RequireAuthorization()
            .WithName("GetSellerSubmissionPhoto")
            .WithSummary("Serves a private submission photo to its owner or authorized staff (never public).")
            .Produces(StatusCodes.Status200OK, contentType: "image/webp")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/notifications", async Task<IResult> (
                ListSellerNotificationsHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                bool unreadOnly = false,
                int limit = 50,
                CancellationToken cancellationToken = default) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "read", ownerUserId);
                var items = await handler.HandleAsync(
                    new ListSellerNotificationsQuery(ownerUserId, unreadOnly, limit),
                    cancellationToken);
                return TypedResults.Ok(items);
            })
            .RequireAuthorization()
            .WithName("ListSellerNotifications")
            .WithSummary("Lists the caller's own seller-submission decision notifications.")
            .Produces<IReadOnlyList<SellerNotificationDto>>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/notifications/read-all", async Task<IResult> (
                MarkAllSellerNotificationsReadHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "read", ownerUserId);
                var changed = await handler.HandleAsync(
                    new MarkAllSellerNotificationsReadCommand(ownerUserId),
                    cancellationToken);
                return TypedResults.Ok(changed);
            })
            .RequireAuthorization()
            .WithName("MarkAllSellerNotificationsRead")
            .WithSummary("Marks all of the caller's own seller-submission notifications as read.")
            .Produces<int>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapPost("/notifications/{notificationId:guid}/read", async Task<IResult> (
                Guid notificationId,
                MarkSellerNotificationReadHandler handler,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } ownerUserId)
                {
                    return UnauthorizedActor();
                }

                authorization.RequireAccess("SellerSubmission", "read", ownerUserId);
                var found = await handler.HandleAsync(
                    new MarkSellerNotificationReadCommand(ownerUserId, notificationId),
                    cancellationToken);
                return found ? TypedResults.NoContent() : TypedResults.NotFound();
            })
            .RequireAuthorization()
            .WithName("MarkSellerNotificationRead")
            .WithSummary("Marks one of the caller's own seller-submission notifications as read.")
            .Produces(StatusCodes.Status204NoContent)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static void MapStaffEndpoints(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/staff/seller-submissions")
            .WithTags(StaffTag)
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .AddEndpointFilter<NoStoreFilter>();

        group.MapGet("", async Task<IResult> (
                ListSellerSubmissionsHandler handler,
                IResourceAuthorization authorization,
                string? status = null,
                int page = 1,
                int pageSize = 20,
                CancellationToken cancellationToken = default) =>
            {
                authorization.RequireAccess("SellerSubmission", "read");

                SellerSubmissionStatus? parsedStatus = null;
                if (!string.IsNullOrWhiteSpace(status))
                {
                    if (!Enum.TryParse<SellerSubmissionStatus>(status, true, out var value))
                    {
                        return TypedResults.ValidationProblem(new Dictionary<string, string[]>
                        {
                            ["status"] = [$"Unknown seller submission status '{status}'."],
                        });
                    }

                    parsedStatus = value;
                }

                var result = await handler.HandleAsync(
                    new ListStaffSellerSubmissionsQuery(parsedStatus, page, pageSize),
                    cancellationToken);
                return result.ToHttpResult(paged => TypedResults.Ok(paged));
            })
            .RequireAuthorization()
            .WithName("ListStaffSellerSubmissions")
            .WithSummary("Staff review queue of seller submissions, optionally filtered by status.")
            .Produces<PagedResult<SellerSubmissionSummaryDto>>()
            .ProducesValidationProblem()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/{id:guid}", async Task<IResult> (
                Guid id,
                HttpContext httpContext,
                GetSellerSubmissionHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "read");
                var result = await handler.HandleAsync(
                    new GetSellerSubmissionQuery(id, null, IsStaff: true),
                    cancellationToken);
                return OkDetailWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .WithName("GetStaffSellerSubmission")
            .WithSummary("Staff view of one seller submission with its current ETag.")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id:guid}/photos/{photoId:guid}", async Task<IResult> (
                Guid id,
                Guid photoId,
                GetSellerSubmissionPhotoHandler handler,
                ISellerPhotoStore store,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "read");
                var result = await handler.HandleAsync(
                    new GetSellerSubmissionPhotoQuery(id, photoId, null, IsStaff: true),
                    cancellationToken);
                return await PhotoResultAsync(result, store, cancellationToken);
            })
            .RequireAuthorization()
            .WithName("GetStaffSellerSubmissionPhoto")
            .WithSummary("Staff-only private photo read for reviewing a submission.")
            .Produces(StatusCodes.Status200OK, contentType: "image/webp")
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:guid}/start-review", async Task<IResult> (
                Guid id,
                HttpContext httpContext,
                StartSellerSubmissionReviewHandler handler,
                ISellerSubmissionRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "review");
                var precondition = await EvaluateStaffIfMatchAsync(id, httpContext, repository, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(new StartSellerSubmissionReviewCommand(id), cancellationToken);
                return OkWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("StartSellerSubmissionReview")
            .WithSummary("Moves a submitted seller offer into review (If-Match required).")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/{id:guid}/approve", async Task<IResult> (
                Guid id,
                HttpContext httpContext,
                ApproveSellerSubmissionHandler handler,
                ISellerSubmissionRepository repository,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "review");
                var precondition = await EvaluateStaffIfMatchAsync(id, httpContext, repository, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                // The reviewer is always the authenticated caller, never a body field.
                var result = await handler.HandleAsync(
                    new ApproveSellerSubmissionCommand(id, Actor(currentUser)),
                    cancellationToken);
                return OkWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ApproveSellerSubmission")
            .WithSummary("Approves a seller offer as a review outcome only; never creates or publishes a listing.")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/{id:guid}/reject", async Task<IResult> (
                Guid id,
                SellerSubmissionReasonRequest input,
                HttpContext httpContext,
                RejectSellerSubmissionHandler handler,
                ISellerSubmissionRepository repository,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "review");
                var precondition = await EvaluateStaffIfMatchAsync(id, httpContext, repository, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(
                    new RejectSellerSubmissionCommand(id, Actor(currentUser), input?.Reason),
                    cancellationToken);
                return OkWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RejectSellerSubmission")
            .WithSummary("Rejects a seller offer; the trimmed reason (max 500 chars) is mandatory.")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/{id:guid}/changes-requested", async Task<IResult> (
                Guid id,
                SellerSubmissionReasonRequest input,
                HttpContext httpContext,
                RequestSellerSubmissionChangesHandler handler,
                ISellerSubmissionRepository repository,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("SellerSubmission", "review");
                var precondition = await EvaluateStaffIfMatchAsync(id, httpContext, repository, cancellationToken);
                if (precondition is not null)
                {
                    return precondition;
                }

                var result = await handler.HandleAsync(
                    new RequestSellerSubmissionChangesCommand(id, Actor(currentUser), input?.Reason),
                    cancellationToken);
                return OkWithETag(httpContext, result);
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RequestSellerSubmissionChanges")
            .WithSummary("Returns a seller offer for changes; the trimmed reason (max 500 chars) is mandatory.")
            .Produces<SellerSubmissionDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);
    }

    private static IResult OkDetailWithETag(HttpContext httpContext, Result<SellerSubmissionDto> result)
    {
        if (result.IsSuccess)
        {
            httpContext.Response.Headers.ETag = SellerSubmissionConcurrency.ETag(result.Value.Id, result.Value.Revision);
        }

        return result.ToHttpResult(dto => TypedResults.Ok(dto));
    }

    private static IResult OkWithETag(HttpContext httpContext, Result<SellerSubmissionDto> result)
    {
        if (result.IsSuccess)
        {
            httpContext.Response.Headers.ETag = SellerSubmissionConcurrency.ETag(result.Value.Id, result.Value.Revision);
        }

        return result.ToHttpResult(dto => TypedResults.Ok(dto));
    }

    private static async Task<IResult?> EvaluateStaffIfMatchAsync(
        Guid id,
        HttpContext httpContext,
        ISellerSubmissionRepository repository,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(httpContext.Request.Headers.IfMatch.ToString()))
        {
            return Preconditions.PreconditionRequired(
                "seller_submission.precondition_required",
                "Reload the submission and send its ETag in If-Match before changing it.");
        }

        var submission = await repository.GetByIdAsync(id, cancellationToken);
        if (submission is null)
        {
            return null; // handler returns the uniform 404
        }

        return Preconditions.EvaluateIfMatch(httpContext.Request, SellerSubmissionConcurrency.ETag(submission))
            == PreconditionOutcome.Matched
            ? null
            : Preconditions.PreconditionFailed(
                "seller_submission.version_conflict",
                "The submission was changed by another reviewer. Reload it and try again.");
    }

    private static async Task<IResult?> EvaluateOwnerIfMatchAsync(
        Guid id,
        Guid ownerUserId,
        HttpContext httpContext,
        ISellerSubmissionRepository repository,
        CancellationToken cancellationToken)
    {
        var submission = await repository.GetByIdAsync(id, cancellationToken);
        if (submission is null || submission.OwnerUserId != ownerUserId)
        {
            // Anti-IDOR: let the handler return the uniform 404 without revealing existence.
            return null;
        }

        if (string.IsNullOrWhiteSpace(httpContext.Request.Headers.IfMatch.ToString()))
        {
            return Preconditions.PreconditionRequired(
                "seller_submission.precondition_required",
                "Reload the submission and send its ETag in If-Match before changing it.");
        }

        return Preconditions.EvaluateIfMatch(httpContext.Request, SellerSubmissionConcurrency.ETag(submission))
            == PreconditionOutcome.Matched
            ? null
            : Preconditions.PreconditionFailed(
                "seller_submission.version_conflict",
                "The submission was changed. Reload it and try again.");
    }

    private static async Task<IResult> PhotoResultAsync(
        Result<SellerPhotoContent> result,
        ISellerPhotoStore store,
        CancellationToken cancellationToken)
    {
        if (result.IsFailure)
        {
            return ApiResultExtensions.Problem(result.Error);
        }

        var bytes = await store.ReadAsync(result.Value.File, cancellationToken);
        return bytes is null
            ? ApiResultExtensions.Problem(Error.NotFound(
                "seller_submission.photo_not_found",
                "The seller submission photo was not found."))
            : Results.File(bytes, result.Value.ContentType);
    }

    private static ProblemHttpResult UnauthorizedActor() =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status401Unauthorized,
            "auth.required",
            "An authenticated caller is required.",
            exposeInternalDetail: false));

    private static string Actor(ICurrentUser currentUser) =>
        !string.IsNullOrWhiteSpace(currentUser.Email)
            ? currentUser.Email
            : currentUser.UserId?.ToString() ?? "staff";

    private sealed class NoStoreFilter : IEndpointFilter
    {
        public async ValueTask<object?> InvokeAsync(
            EndpointFilterInvocationContext context,
            EndpointFilterDelegate next)
        {
            context.HttpContext.Response.Headers.CacheControl = "no-store";
            return await next(context);
        }
    }
}
