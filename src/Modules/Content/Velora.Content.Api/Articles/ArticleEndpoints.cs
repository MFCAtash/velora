using System.Security.Claims;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Application.FeatureFlags;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Application.Articles;
using Velora.Content.Contracts;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Api.Articles;

/// <summary>Strong ETag for article resources; the integer version token is the concurrency guard.</summary>
public static class ArticleETags
{
    public static string ForVersion(Guid id, int version) =>
        Preconditions.StrongETag($"article-{id:N}-{version}");

    public static string For(ArticleDto dto)
    {
        ArgumentNullException.ThrowIfNull(dto);
        return ForVersion(dto.Id, dto.Version);
    }
}

public static class ArticleEndpoints
{
    private const string Tag = "Content - Articles";

    public static IEndpointRouteBuilder MapArticleEndpoints(this IEndpointRouteBuilder app)
    {
        MapPublicEndpoints(app);
        MapStaffEndpoints(app);
        return app;
    }

    private static void MapPublicEndpoints(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/content").WithTags(Tag);

        group.MapGet("/articles", async (
                HttpContext http,
                ListPublicArticlesHandler handler,
                IPublicFeatureFlagGate featureGate,
                string? locale = null,
                string? search = null,
                int page = 1,
                int pageSize = 20,
                CancellationToken cancellationToken = default) =>
            {
                var disabled = await RequirePublicFeatureAsync(
                    http, featureGate, ContentContract.ArticlesFeatureFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(
                    new ListPublicArticlesQuery(locale, page, pageSize, search),
                    cancellationToken);
                if (result.IsSuccess)
                {
                    ApplyPublicCacheControl(http);
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .AllowAnonymous()
            .WithName("ListPublicArticles")
            .WithSummary("Lists published editorial articles for a locale with optional title/slug/summary search (F6/6B); gated by content.articles server-side.")
            .Produces<PagedResult<PublicArticleSummaryDto>>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/articles/{slug}", async (
                string slug,
                HttpContext http,
                GetPublicArticleHandler handler,
                IPublicFeatureFlagGate featureGate,
                string? locale = null,
                CancellationToken cancellationToken = default) =>
            {
                var disabled = await RequirePublicFeatureAsync(
                    http, featureGate, ContentContract.ArticlesFeatureFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(new GetPublicArticleQuery(slug, locale), cancellationToken);
                if (result.IsSuccess)
                {
                    ApplyPublicCacheControl(http);
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .AllowAnonymous()
            .WithName("GetPublicArticle")
            .WithSummary("Reads one published article by slug for a locale (F6/6B); gated by content.articles server-side.")
            .Produces<PublicArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/offline-pack", async (
                HttpContext http,
                GetOfflinePackHandler handler,
                IPublicFeatureFlagGate featureGate,
                string? locale = null,
                CancellationToken cancellationToken = default) =>
            {
                var disabled = await RequirePublicFeatureAsync(
                    http, featureGate, ContentContract.OfflinePackFeatureFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(new GetOfflinePackQuery(locale), cancellationToken);
                if (result.IsSuccess)
                {
                    // Public content only. The client caches a pack only after explicit user opt-in.
                    ApplyPublicCacheControl(http);
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .AllowAnonymous()
            .WithName("GetOfflinePack")
            .WithSummary("Versioned public offline pack of published articles with expiry (F6/6B); gated by content.offline-pack server-side.")
            .Produces<OfflinePackDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static void MapStaffEndpoints(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/content").WithTags(Tag);

        group.MapGet("/admin/articles", async (
                HttpContext http,
                ListStaffArticlesHandler handler,
                IResourceAuthorization authorization,
                string? status = null,
                string? locale = null,
                string? search = null,
                int page = 1,
                int pageSize = 20,
                CancellationToken cancellationToken = default) =>
            {
                authorization.RequireAccess("Content", "read");
                http.Response.Headers.CacheControl = "no-store";
                var result = await handler.HandleAsync(
                    new ListStaffArticlesQuery(status, locale, search, page, pageSize),
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("ListStaffArticles")
            .WithSummary("Staff editorial queue across draft/review/scheduled/published/archived (F6/6B).")
            .Produces<PagedResult<ArticleListItemDto>>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/articles", async Task<IResult> (
                CreateArticleRequest request,
                HttpContext http,
                CreateArticleHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "write");
                var result = await handler.HandleAsync(
                    new CreateArticleCommand(ToInputs(request.Translations), GetActor(http)),
                    cancellationToken);
                return ArticleResult(http, result, created: true);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CreateArticle")
            .WithSummary("Creates a draft article with localized translations/blocks (staff Content:write).")
            .Produces<ArticleDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/articles/{id:guid}", async (
                Guid id,
                HttpContext http,
                GetArticleHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "read");
                var result = await handler.HandleAsync(new GetArticleQuery(id), cancellationToken);
                if (result.IsSuccess)
                {
                    http.Response.Headers.ETag = ArticleETags.For(result.Value);
                    http.Response.Headers.CacheControl = "no-store";
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("GetArticle")
            .WithSummary("Gets a full article including revisions and publications with its strong ETag (staff).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/articles/{id:guid}/preview", async (
                Guid id,
                HttpContext http,
                PreviewArticleHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "read");
                http.Response.Headers.CacheControl = "no-store";
                var result = await handler.HandleAsync(new PreviewArticleQuery(id), cancellationToken);
                if (result.IsSuccess)
                {
                    http.Response.Headers.ETag = ArticleETags.For(result.Value);
                }

                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("PreviewArticle")
            .WithSummary("Authorized staff preview of unpublished article content (draft/review/scheduled).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPatch("/articles/{id:guid}", async Task<IResult> (
                Guid id,
                UpdateArticleRequest request,
                HttpContext http,
                UpdateArticleHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "write");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new UpdateArticleCommand(
                        id,
                        ToInputs(request.Translations),
                        request.ChangeSummary,
                        GetActor(http),
                        precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("UpdateArticle")
            .WithSummary("Updates article content and records a revision; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/articles/{id:guid}/submit-review", async Task<IResult> (
                Guid id,
                HttpContext http,
                SubmitArticleForReviewHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "submit");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new SubmitArticleForReviewCommand(id, GetActor(http), precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("SubmitArticleForReview")
            .WithSummary("Moves a draft article into review; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/articles/{id:guid}/publish", async Task<IResult> (
                Guid id,
                HttpContext http,
                PublishArticleHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "publish");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new PublishArticleCommand(id, GetActor(http), precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("PublishArticle")
            .WithSummary("Publishes an in-review or due scheduled article with publication records; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/articles/{id:guid}/reject", async Task<IResult> (
                Guid id,
                RejectArticleRequest request,
                HttpContext http,
                RejectArticleHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "publish");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new RejectArticleCommand(id, request.Reason, GetActor(http), precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RejectArticle")
            .WithSummary("Returns an in-review or scheduled article to draft with a required editorial reason; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/articles/{id:guid}/schedule", async Task<IResult> (
                Guid id,
                ScheduleArticlePublishRequest request,
                HttpContext http,
                ScheduleArticlePublishHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "publish");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new ScheduleArticlePublishCommand(id, request.ScheduledAt, GetActor(http), precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ScheduleArticlePublish")
            .WithSummary("Schedules an in-review article for future publication (delayed outbox row); requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/articles/{id:guid}/schedule/cancel", async Task<IResult> (
                Guid id,
                HttpContext http,
                CancelScheduledArticlePublishHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "publish");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new CancelScheduledArticlePublishCommand(id, GetActor(http), precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CancelScheduledArticlePublish")
            .WithSummary("Cancels a pending scheduled publication and returns the article to review; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapPost("/articles/{id:guid}/archive", async Task<IResult> (
                Guid id,
                HttpContext http,
                ArchiveArticleHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "publish");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new ArchiveArticleCommand(id, GetActor(http), precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("ArchiveArticle")
            .WithSummary("Archives an article so it leaves public reading lists; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);

        group.MapGet("/articles/{id:guid}/revisions", async (
                Guid id,
                HttpContext http,
                ListArticleRevisionsHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "read");
                http.Response.Headers.CacheControl = "no-store";
                var result = await handler.HandleAsync(new ListArticleRevisionsQuery(id), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("ListArticleRevisions")
            .WithSummary("Lists immutable content revisions newest-first (staff).")
            .Produces<IReadOnlyList<ArticleRevisionDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/articles/{id:guid}/revisions/{revisionNumber:int}", async (
                Guid id,
                int revisionNumber,
                HttpContext http,
                GetArticleRevisionHandler handler,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "read");
                http.Response.Headers.CacheControl = "no-store";
                var result = await handler.HandleAsync(new GetArticleRevisionQuery(id, revisionNumber), cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("GetArticleRevision")
            .WithSummary("Gets one immutable article revision snapshot (staff).")
            .Produces<ArticleRevisionDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/articles/{id:guid}/revisions/{revisionNumber:int}/diff", async (
                Guid id,
                int revisionNumber,
                HttpContext http,
                GetArticleRevisionDiffHandler handler,
                IResourceAuthorization authorization,
                int? againstRevision = null,
                CancellationToken cancellationToken = default) =>
            {
                authorization.RequireAccess("Content", "read");
                http.Response.Headers.CacheControl = "no-store";
                var result = await handler.HandleAsync(
                    new GetArticleRevisionDiffQuery(id, revisionNumber, againstRevision),
                    cancellationToken);
                return result.ToHttpResult(TypedResults.Ok);
            })
            .RequireAuthorization()
            .WithName("DiffArticleRevision")
            .WithSummary("Diffs a revision against the previous or a specified revision (staff).")
            .Produces<ArticleDiffDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/articles/{id:guid}/revisions/{revisionNumber:int}/restore", async Task<IResult> (
                Guid id,
                int revisionNumber,
                RestoreArticleRevisionRequest? request,
                HttpContext http,
                RestoreArticleRevisionHandler handler,
                IArticleRepository repository,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Content", "write");
                var precondition = await RequireIfMatchAsync(id, http, repository, cancellationToken);
                if (precondition.Error is not null)
                {
                    return precondition.Error;
                }

                var result = await handler.HandleAsync(
                    new RestoreArticleRevisionCommand(
                        id,
                        revisionNumber,
                        request?.ChangeSummary,
                        GetActor(http),
                        precondition.Version),
                    cancellationToken);
                return ArticleResult(http, result);
            })
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true))
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RestoreArticleRevision")
            .WithSummary("Restores an earlier revision as a new draft revision; requires If-Match (412/428).")
            .Produces<ArticleDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status412PreconditionFailed)
            .ProducesProblem(StatusCodes.Status428PreconditionRequired);
    }

    private static IResult ArticleResult(
        HttpContext http,
        Result<ArticleDto> result,
        bool created = false)
    {
        if (result.IsFailure)
        {
            return ApiResultExtensions.Problem(result.Error);
        }

        http.Response.Headers.ETag = ArticleETags.For(result.Value);
        http.Response.Headers.CacheControl = "no-store";
        return created
            ? Results.Created($"/api/v1/content/articles/{result.Value.Id}", result.Value)
            : Results.Ok(result.Value);
    }

    private static async Task<(IResult? Error, int Version)> RequireIfMatchAsync(
        Guid id,
        HttpContext http,
        IArticleRepository repository,
        CancellationToken cancellationToken)
    {
        var article = await repository.GetByIdAsync(id, cancellationToken);
        if (article is null)
        {
            return (ApiResultExtensions.Problem(Error.NotFound("article.not_found", "Article was not found.")), 0);
        }

        if (string.IsNullOrWhiteSpace(http.Request.Headers.IfMatch.ToString()))
        {
            return (Preconditions.PreconditionRequired(), article.Version);
        }

        var etag = ArticleETags.ForVersion(id, article.Version);
        return Preconditions.EvaluateIfMatch(http.Request, etag) == PreconditionOutcome.Matched
            ? (null, article.Version)
            : (Preconditions.PreconditionFailed(), article.Version);
    }

    private static string GetActor(HttpContext http) =>
        http.User.Identity?.Name
        ?? http.User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? "unknown";

    /// <summary>
    /// Public content endpoints enforce their code-owned feature flag on the server. Disabled,
    /// kill-switched or missing flags fail closed with an indistinguishable 404 so consumers
    /// cannot bypass a rollout/kill switch by calling the API directly.
    /// </summary>
    private static async Task<IResult?> RequirePublicFeatureAsync(
        HttpContext http,
        IPublicFeatureFlagGate featureGate,
        string key,
        CancellationToken cancellationToken)
    {
        var userId = Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsed)
            ? parsed
            : (Guid?)null;
        var roles = http.User.FindAll(ClaimTypes.Role).Select(claim => claim.Value).ToArray();
        if (await featureGate.IsEnabledAsync(key, userId, roles, cancellationToken))
        {
            return null;
        }

        http.Response.Headers.CacheControl = "no-store";
        return ApiResultExtensions.Problem(Error.NotFound(
            "content.feature_disabled",
            "This content feature is not available."));
    }

    /// <summary>
    /// Anonymous callers may share the short public cache; authenticated callers are evaluated
    /// against role/rollout rules and therefore must never be served from a shared cache.
    /// </summary>
    private static void ApplyPublicCacheControl(HttpContext http) =>
        http.Response.Headers.CacheControl = http.User.Identity?.IsAuthenticated == true
            ? "private, max-age=60"
            : "public, max-age=60";

    private static List<ArticleTranslationInput> ToInputs(
        IReadOnlyList<ArticleTranslationRequest>? translations) =>
        translations?
            .Where(item => item is not null)
            .Select(item => new ArticleTranslationInput(
                item.Locale ?? string.Empty,
                item.Slug ?? string.Empty,
                item.Title ?? string.Empty,
                item.Summary,
                (item.Blocks ?? [])
                    .Where(block => block is not null)
                    .Select(block => new ArticleBlock(
                        block.Type ?? string.Empty,
                        block.Text,
                        block.Items?.ToList(),
                        block.Level,
                        block.MediaUrl,
                        block.MediaAlt,
                        block.Caption,
                        block.Source,
                        block.Label))
                    .ToList()))
            .ToList()
        ?? [];
}

public sealed record ArticleBlockRequest(
    string? Type,
    string? Text = null,
    IReadOnlyList<string>? Items = null,
    int? Level = null,
    string? MediaUrl = null,
    string? MediaAlt = null,
    string? Caption = null,
    string? Source = null,
    string? Label = null);

public sealed record ArticleTranslationRequest(
    string? Locale,
    string? Slug,
    string? Title,
    string? Summary = null,
    IReadOnlyList<ArticleBlockRequest>? Blocks = null);

public sealed record CreateArticleRequest(IReadOnlyList<ArticleTranslationRequest>? Translations);

public sealed record UpdateArticleRequest(
    IReadOnlyList<ArticleTranslationRequest>? Translations,
    string? ChangeSummary = null);

public sealed record RejectArticleRequest(string? Reason);

public sealed record ScheduleArticlePublishRequest(DateTimeOffset ScheduledAt);

public sealed record RestoreArticleRevisionRequest(string? ChangeSummary = null);
