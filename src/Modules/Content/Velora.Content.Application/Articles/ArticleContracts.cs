using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Application.Articles;

public sealed record ArticleBlockDto(
    string Type,
    string? Text,
    IReadOnlyList<string>? Items,
    int? Level,
    string? MediaUrl,
    string? MediaAlt,
    string? Caption,
    string? Source,
    string? Label);

public sealed record ArticleTranslationDto(
    string Locale,
    string Slug,
    string Title,
    string? Summary,
    IReadOnlyList<ArticleBlockDto> Blocks);

public sealed record ArticleTranslationSummaryDto(
    string Locale,
    string Slug,
    string Title,
    string? Summary);

public sealed record ArticleRevisionDto(
    Guid Id,
    int RevisionNumber,
    string ChangeSummary,
    string EditedBy,
    DateTimeOffset CreatedAt,
    IReadOnlyList<ArticleTranslationDto> Translations);

public sealed record ArticlePublicationDto(
    Guid Id,
    string Locale,
    int Version,
    DateTimeOffset PublishedAt,
    string PublishedBy);

public sealed record ArticleDto(
    Guid Id,
    string Status,
    int Version,
    string? AuthorId,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string UpdatedBy,
    DateTimeOffset? ScheduledPublishAt,
    DateTimeOffset? PublishedAt,
    IReadOnlyList<ArticleTranslationDto> Translations,
    IReadOnlyList<ArticleRevisionDto> Revisions,
    IReadOnlyList<ArticlePublicationDto> Publications,
    string? RejectionReason,
    string? RejectedBy,
    DateTimeOffset? RejectedAt);

public sealed record ArticleListItemDto(
    Guid Id,
    string Status,
    int Version,
    IReadOnlyList<ArticleTranslationSummaryDto> Translations,
    DateTimeOffset? ScheduledPublishAt,
    DateTimeOffset? PublishedAt,
    DateTimeOffset UpdatedAt,
    string UpdatedBy);

public sealed record PublicArticleSummaryDto(
    Guid Id,
    string Locale,
    string Slug,
    string Title,
    string? Summary,
    int WordCount,
    int ReadingMinutes,
    string ReadingDepth,
    IReadOnlyList<string> AvailableLocales,
    DateTimeOffset PublishedAt,
    DateTimeOffset UpdatedAt,
    int Version);

public sealed record PublicArticleDto(
    Guid Id,
    string Locale,
    string Slug,
    string Title,
    string? Summary,
    IReadOnlyList<ArticleBlockDto> Blocks,
    int WordCount,
    int ReadingMinutes,
    string ReadingDepth,
    IReadOnlyList<string> AvailableLocales,
    DateTimeOffset PublishedAt,
    DateTimeOffset UpdatedAt,
    int Version,
    string? AuthorId);

public sealed record OfflinePackDto(
    string Version,
    string Locale,
    DateTimeOffset GeneratedAt,
    DateTimeOffset ExpiresAt,
    IReadOnlyList<PublicArticleDto> Articles);

public sealed record ArticleDiffChangeDto(
    string Locale,
    string Field,
    string? Before,
    string? After);

public sealed record ArticleDiffDto(
    int FromRevision,
    int ToRevision,
    IReadOnlyList<ArticleDiffChangeDto> Changes);

public interface IArticleRepository
{
    Task<Article?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task AddAsync(Article article, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<string>> FindConflictingSlugsAsync(
        IReadOnlyList<(string Locale, string Slug)> items,
        Guid? excludeArticleId,
        CancellationToken cancellationToken = default);

    Task<PagedResult<ArticleListItemDto>> ListStaffAsync(
        ArticleStatus? status,
        string? locale,
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<PagedResult<PublicArticleSummaryDto>> ListPublishedAsync(
        string locale,
        string? search,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Article>> ListAllPublishedAsync(
        string locale,
        CancellationToken cancellationToken = default);

    Task<Article?> GetPublishedBySlugAsync(
        string slug,
        string locale,
        CancellationToken cancellationToken = default);
}

public interface IContentUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

public static class ArticleLocales
{
    public static Result<string> Normalize(string? locale)
    {
        var value = string.IsNullOrWhiteSpace(locale) ? "fa" : locale.Trim().ToLowerInvariant();
        return value is "fa" or "en"
            ? Result.Success(value)
            : Result.Failure<string>(Error.Validation("article.locale.invalid", "Locale must be 'fa' or 'en'."));
    }
}
