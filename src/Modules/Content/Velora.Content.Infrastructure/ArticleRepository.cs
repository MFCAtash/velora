using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Application.Articles;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Infrastructure;

public sealed class ArticleRepository(ContentDbContext dbContext) : IArticleRepository
{
    public Task<Article?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        dbContext.Articles
            .Include(article => article.Translations)
            .Include(article => article.Revisions)
            .Include(article => article.Publications)
            .FirstOrDefaultAsync(article => article.Id == id, cancellationToken);

    public async Task AddAsync(Article article, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(article);
        await dbContext.Articles.AddAsync(article, cancellationToken).ConfigureAwait(false);
    }

    public async Task<IReadOnlyList<string>> FindConflictingSlugsAsync(
        IReadOnlyList<(string Locale, string Slug)> items,
        Guid? excludeArticleId,
        CancellationToken cancellationToken = default)
    {
        if (items.Count == 0)
        {
            return [];
        }

        var locales = items.Select(item => item.Locale).Distinct(StringComparer.Ordinal).ToArray();
        var slugs = items.Select(item => item.Slug).Distinct(StringComparer.Ordinal).ToArray();
        var query = dbContext.ArticleTranslations.AsNoTracking()
            .Where(translation => locales.Contains(translation.Locale) && slugs.Contains(translation.Slug));
        if (excludeArticleId is not null)
        {
            query = query.Where(translation => translation.ArticleId != excludeArticleId.Value);
        }

        var candidates = await query
            .Select(translation => new { translation.Locale, translation.Slug })
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);
        var candidateSet = candidates
            .Select(candidate => (candidate.Locale, candidate.Slug))
            .ToHashSet();
        return items
            .Where(item => candidateSet.Contains((item.Locale, item.Slug)))
            .Select(item => $"{item.Locale}/{item.Slug}")
            .Distinct(StringComparer.Ordinal)
            .OrderBy(item => item, StringComparer.Ordinal)
            .ToList();
    }

    public async Task<PagedResult<ArticleListItemDto>> ListStaffAsync(
        ArticleStatus? status,
        string? locale,
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Articles
            .AsNoTracking()
            .Include(article => article.Translations)
            .AsQueryable();
        if (status is not null)
        {
            var statusValue = status.Value.ToString();
            query = query.Where(article => article.Status == statusValue);
        }

        if (!string.IsNullOrWhiteSpace(locale))
        {
            query = query.Where(article => article.Translations.Any(translation => translation.Locale == locale));
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLike(search)}%";
            query = query.Where(article => article.Translations.Any(translation =>
                EF.Functions.ILike(translation.Title, pattern, "\\") ||
                EF.Functions.ILike(translation.Slug, pattern, "\\") ||
                (translation.Summary != null && EF.Functions.ILike(translation.Summary, pattern, "\\"))));
        }

        var total = await query.CountAsync(cancellationToken).ConfigureAwait(false);
        var articles = await query
            .OrderByDescending(article => article.UpdatedAt)
            .ThenByDescending(article => article.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var items = articles
            .Select(article =>
            {
                var item = ArticleMapper.ToListItem(article);
                if (string.IsNullOrWhiteSpace(locale))
                {
                    return item;
                }

                return item with
                {
                    Translations = item.Translations
                        .Where(translation => string.Equals(translation.Locale, locale, StringComparison.Ordinal))
                        .ToList(),
                };
            })
            .ToList();
        return new PagedResult<ArticleListItemDto>(items, page, pageSize, total);
    }

    public async Task<PagedResult<PublicArticleSummaryDto>> ListPublishedAsync(
        string locale,
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = PublishedQuery(locale);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{EscapeLike(search.Trim())}%";
            query = query.Where(article => article.Translations.Any(translation =>
                translation.Locale == locale &&
                (EF.Functions.ILike(translation.Title, pattern, "\\") ||
                 EF.Functions.ILike(translation.Slug, pattern, "\\") ||
                 (translation.Summary != null && EF.Functions.ILike(translation.Summary, pattern, "\\")))));
        }

        var total = await query.CountAsync(cancellationToken).ConfigureAwait(false);
        var articles = await query
            .OrderByDescending(article => article.PublishedAt)
            .ThenByDescending(article => article.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

        var items = articles
            .Select(article => ArticleMapper.ToPublicSummary(article, locale))
            .Where(item => item is not null)
            .Select(item => item!)
            .ToList();
        return new PagedResult<PublicArticleSummaryDto>(items, page, pageSize, total);
    }

    public async Task<IReadOnlyList<Article>> ListAllPublishedAsync(
        string locale,
        CancellationToken cancellationToken = default) =>
        await PublishedQuery(locale)
            .OrderByDescending(article => article.PublishedAt)
            .ThenByDescending(article => article.Id)
            .ToListAsync(cancellationToken)
            .ConfigureAwait(false);

    public Task<Article?> GetPublishedBySlugAsync(
        string slug,
        string locale,
        CancellationToken cancellationToken = default) =>
        PublishedQuery(locale)
            .FirstOrDefaultAsync(
                article => article.Translations.Any(translation =>
                    translation.Locale == locale && translation.Slug == slug),
                cancellationToken);

    private IQueryable<Article> PublishedQuery(string locale)
    {
        var published = nameof(ArticleStatus.Published);
        return dbContext.Articles
            .AsNoTracking()
            .Include(article => article.Translations)
            .Where(article =>
                article.Status == published &&
                article.Translations.Any(translation => translation.Locale == locale));
    }

    private static string EscapeLike(string value) =>
        value.Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);
}
