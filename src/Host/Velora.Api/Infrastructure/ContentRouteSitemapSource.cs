using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Content.Domain.Articles;
using Velora.Content.Infrastructure;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Read-only Content query for the Catalog sitemap endpoint (B-08). Content contributes its
/// public article index, published article slugs available in both locales (matching the
/// prerender contract) and the opt-in offline pack route. Drafts, scheduled, archived and
/// staff-only routes are never exposed.
/// </summary>
public sealed class ContentRouteSitemapSource(ContentDbContext db) : IPublicRouteSitemapSource
{
    public async Task<IReadOnlyList<string>> GetPathsAsync(CancellationToken cancellationToken = default)
    {
        var articles = await db.Articles
            .AsNoTracking()
            .Where(article => article.Status == nameof(ArticleStatus.Published))
            .Select(article => new
            {
                Persian = article.Translations
                    .Where(translation => translation.Locale == "fa")
                    .Select(translation => translation.Slug)
                    .ToList(),
                English = article.Translations
                    .Where(translation => translation.Locale == "en")
                    .Select(translation => translation.Slug)
                    .ToList(),
            })
            .ToListAsync(cancellationToken);

        var paths = new List<string> { "/articles", "/offline" };
        foreach (var article in articles)
        {
            foreach (var slug in article.Persian.Where(slug => article.English.Contains(slug, StringComparer.Ordinal)))
            {
                var path = $"/articles/{Uri.EscapeDataString(slug)}";
                if (!paths.Contains(path, StringComparer.Ordinal))
                {
                    paths.Add(path);
                }
            }
        }

        return paths;
    }
}
