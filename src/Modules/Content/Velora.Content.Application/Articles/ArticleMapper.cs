using System.Security.Cryptography;
using System.Text;
using Velora.Content.Contracts;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Application.Articles;

public static class ArticleMapper
{
    public static ArticleBlockDto ToDto(ArticleBlock block) => new(
        block.Type,
        block.Text,
        block.Items?.ToArray(),
        block.Level,
        block.MediaUrl,
        block.MediaAlt,
        block.Caption,
        block.Source,
        block.Label);

    public static ArticleTranslationDto ToDto(ArticleTranslation translation) => new(
        translation.Locale,
        translation.Slug,
        translation.Title,
        translation.Summary,
        translation.ReadBlocks().Select(ToDto).ToList());

    public static ArticleTranslationSummaryDto ToSummaryDto(ArticleTranslation translation) => new(
        translation.Locale,
        translation.Slug,
        translation.Title,
        translation.Summary);

    public static ArticleDto ToDto(Article article) => new(
        article.Id,
        article.Status,
        article.Version,
        article.AuthorId,
        article.CreatedAt,
        article.UpdatedAt,
        article.UpdatedBy,
        article.ScheduledPublishAt,
        article.PublishedAt,
        article.Translations.OrderBy(item => item.Locale, StringComparer.Ordinal).Select(ToDto).ToList(),
        article.Revisions
            .OrderByDescending(item => item.RevisionNumber)
            .Take(Article.MaxRevisionsReturned)
            .Select(ToDto)
            .ToList(),
        article.Publications
            .OrderByDescending(item => item.PublishedAt)
            .Select(item => new ArticlePublicationDto(item.Id, item.Locale, item.Version, item.PublishedAt, item.PublishedBy))
            .ToList(),
        article.RejectionReason,
        article.RejectedBy,
        article.RejectedAt);

    public static ArticleRevisionDto ToDto(ArticleRevision revision)
    {
        var snapshot = ArticleSnapshotCodec.Deserialize(revision.SnapshotJson);
        var translations = snapshot.Translations
            .Select(item => new ArticleTranslationDto(
                item.Locale,
                item.Slug,
                item.Title,
                item.Summary,
                (item.Blocks ?? []).Select(ToDto).ToList()))
            .ToList();
        return new ArticleRevisionDto(
            revision.Id,
            revision.RevisionNumber,
            revision.ChangeSummary,
            revision.EditedBy,
            revision.CreatedAt,
            translations);
    }

    public static ArticleListItemDto ToListItem(Article article) => new(
        article.Id,
        article.Status,
        article.Version,
        article.Translations
            .OrderBy(item => item.Locale, StringComparer.Ordinal)
            .Select(ToSummaryDto)
            .ToList(),
        article.ScheduledPublishAt,
        article.PublishedAt,
        article.UpdatedAt,
        article.UpdatedBy);

    public static PublicArticleSummaryDto? ToPublicSummary(Article article, string locale)
    {
        var translation = article.Translations.FirstOrDefault(item => item.Locale == locale);
        if (translation is null)
        {
            return null;
        }

        var reading = ArticleReadingMetadata.ForTranslations([translation]);
        return new PublicArticleSummaryDto(
            article.Id,
            locale,
            translation.Slug,
            translation.Title,
            translation.Summary,
            reading.WordCount,
            reading.ReadingMinutes,
            reading.Depth,
            AvailableLocales(article),
            article.PublishedAt ?? article.UpdatedAt,
            article.UpdatedAt,
            article.Version);
    }

    public static PublicArticleDto? ToPublicArticle(Article article, string locale)
    {
        var translation = article.Translations.FirstOrDefault(item => item.Locale == locale);
        if (translation is null)
        {
            return null;
        }

        var reading = ArticleReadingMetadata.ForTranslations([translation]);
        return new PublicArticleDto(
            article.Id,
            locale,
            translation.Slug,
            translation.Title,
            translation.Summary,
            translation.ReadBlocks().Select(ToDto).ToList(),
            reading.WordCount,
            reading.ReadingMinutes,
            reading.Depth,
            AvailableLocales(article),
            article.PublishedAt ?? article.UpdatedAt,
            article.UpdatedAt,
            article.Version,
            article.AuthorId);
    }

    private static List<string> AvailableLocales(Article article) =>
        article.Translations
            .Select(item => item.Locale)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(item => item, StringComparer.Ordinal)
            .ToList();
}

/// <summary>Diff and offline-pack helpers for the Content application layer.</summary>
public static class ArticleDiffCalculator
{
    public static ArticleDiffDto Diff(ArticleRevision from, ArticleRevision? to)
    {
        var before = ArticleSnapshotCodec.Deserialize(from.SnapshotJson);
        var after = to is null
            ? new ArticleSnapshot([])
            : ArticleSnapshotCodec.Deserialize(to.SnapshotJson);
        var changes = new List<ArticleDiffChangeDto>();

        var beforeByLocale = before.Translations.ToDictionary(item => item.Locale, StringComparer.Ordinal);
        var afterByLocale = after.Translations.ToDictionary(item => item.Locale, StringComparer.Ordinal);
        foreach (var locale in beforeByLocale.Keys.Union(afterByLocale.Keys).OrderBy(item => item, StringComparer.Ordinal))
        {
            beforeByLocale.TryGetValue(locale, out var left);
            afterByLocale.TryGetValue(locale, out var right);
            if (left is null)
            {
                changes.Add(new ArticleDiffChangeDto(locale, "translation", null, "added"));
                continue;
            }

            if (right is null)
            {
                changes.Add(new ArticleDiffChangeDto(locale, "translation", "present", null));
                continue;
            }

            AddIfChanged(changes, locale, "slug", left.Slug, right.Slug);
            AddIfChanged(changes, locale, "title", left.Title, right.Title);
            AddIfChanged(changes, locale, "summary", left.Summary, right.Summary);

            var leftBlocks = left.Blocks ?? [];
            var rightBlocks = right.Blocks ?? [];
            var max = Math.Max(leftBlocks.Count, rightBlocks.Count);
            for (var index = 0; index < max; index++)
            {
                var beforeBlock = index < leftBlocks.Count ? Format(leftBlocks[index]) : null;
                var afterBlock = index < rightBlocks.Count ? Format(rightBlocks[index]) : null;
                AddIfChanged(changes, locale, $"blocks[{index}]", beforeBlock, afterBlock);
            }
        }

        return new ArticleDiffDto(from.RevisionNumber, to?.RevisionNumber ?? from.RevisionNumber, changes);
    }

    private static void AddIfChanged(
        List<ArticleDiffChangeDto> changes,
        string locale,
        string field,
        string? before,
        string? after)
    {
        if (!string.Equals(before, after, StringComparison.Ordinal))
        {
            changes.Add(new ArticleDiffChangeDto(locale, field, before, after));
        }
    }

    private static string Format(ArticleBlock block)
    {
        var builder = new StringBuilder(block.Type);
        if (!string.IsNullOrWhiteSpace(block.Text))
        {
            builder.Append(": ").Append(block.Text);
        }

        if (block.Items is { Count: > 0 })
        {
            builder.Append(": ").Append(string.Join(" | ", block.Items));
        }

        if (!string.IsNullOrWhiteSpace(block.MediaUrl))
        {
            builder.Append(": ").Append(block.MediaUrl);
        }

        var text = builder.ToString();
        return text.Length <= 500 ? text : text[..500];
    }
}
