using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Application.Articles;

public sealed record ListPublicArticlesQuery(string? Locale, int Page = 1, int PageSize = 20, string? Search = null)
    : IQuery<Result<PagedResult<PublicArticleSummaryDto>>>;

public sealed class ListPublicArticlesHandler(IArticleRepository repository)
    : IQueryHandler<ListPublicArticlesQuery, Result<PagedResult<PublicArticleSummaryDto>>>
{
    public async Task<Result<PagedResult<PublicArticleSummaryDto>>> HandleAsync(
        ListPublicArticlesQuery query,
        CancellationToken cancellationToken = default)
    {
        var locale = ArticleLocales.Normalize(query.Locale);
        if (locale.IsFailure)
        {
            return Result.Failure<PagedResult<PublicArticleSummaryDto>>(locale.Error);
        }

        return Result.Success(await repository.ListPublishedAsync(
            locale.Value,
            string.IsNullOrWhiteSpace(query.Search) ? null : query.Search.Trim(),
            Math.Max(1, query.Page),
            Math.Clamp(query.PageSize, 1, 50),
            cancellationToken));
    }
}

public sealed record GetPublicArticleQuery(string Slug, string? Locale)
    : IQuery<Result<PublicArticleDto>>;

public sealed class GetPublicArticleHandler(IArticleRepository repository)
    : IQueryHandler<GetPublicArticleQuery, Result<PublicArticleDto>>
{
    public async Task<Result<PublicArticleDto>> HandleAsync(
        GetPublicArticleQuery query,
        CancellationToken cancellationToken = default)
    {
        var locale = ArticleLocales.Normalize(query.Locale);
        if (locale.IsFailure)
        {
            return Result.Failure<PublicArticleDto>(locale.Error);
        }

        var slug = (query.Slug ?? string.Empty).Trim().ToLowerInvariant();
        if (slug.Length == 0)
        {
            return Result.Failure<PublicArticleDto>(Error.Validation("article.slug.required", "Slug is required."));
        }

        var article = await repository.GetPublishedBySlugAsync(slug, locale.Value, cancellationToken);
        if (article is null)
        {
            return Result.Failure<PublicArticleDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var dto = ArticleMapper.ToPublicArticle(article, locale.Value);
        return dto is null
            ? Result.Failure<PublicArticleDto>(Error.NotFound("article.not_found", "Article was not found for the requested locale."))
            : Result.Success(dto);
    }
}

public sealed record GetOfflinePackQuery(string? Locale) : IQuery<Result<OfflinePackDto>>;

public sealed class GetOfflinePackHandler(IArticleRepository repository, IClock clock)
    : IQueryHandler<GetOfflinePackQuery, Result<OfflinePackDto>>
{
    public async Task<Result<OfflinePackDto>> HandleAsync(
        GetOfflinePackQuery query,
        CancellationToken cancellationToken = default)
    {
        var locale = ArticleLocales.Normalize(query.Locale);
        if (locale.IsFailure)
        {
            return Result.Failure<OfflinePackDto>(locale.Error);
        }

        var articles = await repository.ListAllPublishedAsync(locale.Value, cancellationToken);
        var now = clock.UtcNow;
        var version = OfflinePackVersion.Compute(locale.Value, articles.Select(article => (article.Id, article.Version)));
        var items = articles
            .Select(article => ArticleMapper.ToPublicArticle(article, locale.Value))
            .Where(article => article is not null)
            .Select(article => article!)
            .ToList();
        return Result.Success(new OfflinePackDto(version, locale.Value, now, now.AddDays(7), items));
    }
}

public sealed record ListStaffArticlesQuery(
    string? Status,
    string? Locale,
    string? Search,
    int Page = 1,
    int PageSize = 20) : IQuery<Result<PagedResult<ArticleListItemDto>>>;

public sealed class ListStaffArticlesHandler(IArticleRepository repository)
    : IQueryHandler<ListStaffArticlesQuery, Result<PagedResult<ArticleListItemDto>>>
{
    public async Task<Result<PagedResult<ArticleListItemDto>>> HandleAsync(
        ListStaffArticlesQuery query,
        CancellationToken cancellationToken = default)
    {
        ArticleStatus? status = null;
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            if (!Enum.TryParse<ArticleStatus>(query.Status.Trim(), ignoreCase: true, out var parsed))
            {
                return Result.Failure<PagedResult<ArticleListItemDto>>(Error.Validation(
                    "article.status.invalid",
                    "Status must be Draft, InReview, Scheduled, Published or Archived."));
            }

            status = parsed;
        }

        string? locale = null;
        if (!string.IsNullOrWhiteSpace(query.Locale))
        {
            var normalized = ArticleLocales.Normalize(query.Locale);
            if (normalized.IsFailure)
            {
                return Result.Failure<PagedResult<ArticleListItemDto>>(normalized.Error);
            }

            locale = normalized.Value;
        }

        return Result.Success(await repository.ListStaffAsync(
            status,
            locale,
            string.IsNullOrWhiteSpace(query.Search) ? null : query.Search.Trim(),
            Math.Max(1, query.Page),
            Math.Clamp(query.PageSize, 1, 100),
            cancellationToken));
    }
}

public sealed record GetArticleQuery(Guid Id) : IQuery<Result<ArticleDto>>;

public sealed class GetArticleHandler(IArticleRepository repository)
    : IQueryHandler<GetArticleQuery, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        GetArticleQuery query,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(query.Id, cancellationToken);
        return article is null
            ? Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."))
            : Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record PreviewArticleQuery(Guid Id) : IQuery<Result<ArticleDto>>;

public sealed class PreviewArticleHandler(IArticleRepository repository)
    : IQueryHandler<PreviewArticleQuery, Result<ArticleDto>>
{
    public async Task<Result<ArticleDto>> HandleAsync(
        PreviewArticleQuery query,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(query.Id, cancellationToken);
        return article is null
            ? Result.Failure<ArticleDto>(Error.NotFound("article.not_found", "Article was not found."))
            : Result.Success(ArticleMapper.ToDto(article));
    }
}

public sealed record ListArticleRevisionsQuery(Guid Id) : IQuery<Result<IReadOnlyList<ArticleRevisionDto>>>;

public sealed class ListArticleRevisionsHandler(IArticleRepository repository)
    : IQueryHandler<ListArticleRevisionsQuery, Result<IReadOnlyList<ArticleRevisionDto>>>
{
    public async Task<Result<IReadOnlyList<ArticleRevisionDto>>> HandleAsync(
        ListArticleRevisionsQuery query,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(query.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<IReadOnlyList<ArticleRevisionDto>>(Error.NotFound("article.not_found", "Article was not found."));
        }

        IReadOnlyList<ArticleRevisionDto> revisions = article.Revisions
            .OrderByDescending(item => item.RevisionNumber)
            .Select(ArticleMapper.ToDto)
            .ToList();
        return Result.Success(revisions);
    }
}

public sealed record GetArticleRevisionQuery(Guid Id, int RevisionNumber) : IQuery<Result<ArticleRevisionDto>>;

public sealed class GetArticleRevisionHandler(IArticleRepository repository)
    : IQueryHandler<GetArticleRevisionQuery, Result<ArticleRevisionDto>>
{
    public async Task<Result<ArticleRevisionDto>> HandleAsync(
        GetArticleRevisionQuery query,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(query.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleRevisionDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var revision = article.Revisions.FirstOrDefault(item => item.RevisionNumber == query.RevisionNumber);
        return revision is null
            ? Result.Failure<ArticleRevisionDto>(Error.NotFound(
                "article.revision_not_found",
                $"Revision {query.RevisionNumber} was not found."))
            : Result.Success(ArticleMapper.ToDto(revision));
    }
}

public sealed record GetArticleRevisionDiffQuery(Guid Id, int RevisionNumber, int? AgainstRevision)
    : IQuery<Result<ArticleDiffDto>>;

public sealed class GetArticleRevisionDiffHandler(IArticleRepository repository)
    : IQueryHandler<GetArticleRevisionDiffQuery, Result<ArticleDiffDto>>
{
    public async Task<Result<ArticleDiffDto>> HandleAsync(
        GetArticleRevisionDiffQuery query,
        CancellationToken cancellationToken = default)
    {
        var article = await repository.GetByIdAsync(query.Id, cancellationToken);
        if (article is null)
        {
            return Result.Failure<ArticleDiffDto>(Error.NotFound("article.not_found", "Article was not found."));
        }

        var target = article.Revisions.FirstOrDefault(item => item.RevisionNumber == query.RevisionNumber);
        if (target is null)
        {
            return Result.Failure<ArticleDiffDto>(Error.NotFound(
                "article.revision_not_found",
                $"Revision {query.RevisionNumber} was not found."));
        }

        var againstNumber = query.AgainstRevision ?? (query.RevisionNumber > 1 ? query.RevisionNumber - 1 : null);
        if (againstNumber is null)
        {
            var initial = new ArticleRevision(
                article.Id,
                0,
                """{"translations":[]}""",
                "Empty baseline",
                "system",
                target.CreatedAt);
            return Result.Success(ArticleDiffCalculator.Diff(initial, target));
        }

        var baseline = article.Revisions.FirstOrDefault(item => item.RevisionNumber == againstNumber.Value);
        if (baseline is null)
        {
            return Result.Failure<ArticleDiffDto>(Error.NotFound(
                "article.revision_not_found",
                $"Revision {againstNumber.Value} was not found."));
        }

        return Result.Success(ArticleDiffCalculator.Diff(baseline, target));
    }
}
