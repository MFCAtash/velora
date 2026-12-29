using System.Security.Cryptography;
using System.Text;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Domain.Articles.Events;

namespace Velora.Content.Domain.Articles;

public enum ArticleStatus
{
    Draft,
    InReview,
    Scheduled,
    Published,
    Archived,
}

public sealed record ArticleTranslationInput(
    string Locale,
    string Slug,
    string Title,
    string? Summary,
    IReadOnlyList<ArticleBlock> Blocks);

/// <summary>
/// Editorial article aggregate (F6/6B, C2). Independent Content module aggregate: never stored in
/// Catalog. State machine Draft -> InReview -> Scheduled/Published, with reject, archive, restore
/// and optimistic concurrency (Version + strong ETag). Every change is audited (IAuditable).
/// </summary>
public sealed class Article : AggregateRoot<Guid>, IAuditable
{
    public const int MaxSlugLength = 140;
    public const int MaxTitleLength = 200;
    public const int MaxSummaryLength = 500;
    public const int MaxActorLength = 160;
    public const int MaxChangeSummaryLength = 300;
    public const int MaxBlocks = 60;
    public const int MaxRejectionReasonLength = 500;
    public const int MaxRevisionsReturned = 100;
    /// <summary>
    /// Stored revision budget: revision 1 is always preserved as the original draft and the
    /// newest revisions fill the remaining slots. Older intermediate revisions are pruned.
    /// </summary>
    public const int MaxRetainedRevisions = 100;

    private static readonly HashSet<string> SupportedLocales = new(StringComparer.Ordinal) { "fa", "en" };

    private Article()
    {
    }

    public string Status { get; private set; } = nameof(ArticleStatus.Draft);

    public int Version { get; private set; } = 1;

    public string? AuthorId { get; private set; }

    public string UpdatedBy { get; private set; } = string.Empty;

    public DateTimeOffset? ScheduledPublishAt { get; private set; }

    public DateTimeOffset? PublishedAt { get; private set; }

    /// <summary>Editorial reason from the most recent rejection; cleared when the article is published.</summary>
    public string? RejectionReason { get; private set; }

    public string? RejectedBy { get; private set; }

    public DateTimeOffset? RejectedAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public List<ArticleTranslation> Translations { get; private set; } = [];

    public List<ArticleRevision> Revisions { get; private set; } = [];

    public List<ArticlePublication> Publications { get; private set; } = [];

    public ArticleStatus StatusValue => Enum.Parse<ArticleStatus>(Status, ignoreCase: false);

    public static Result<Article> Create(
        IReadOnlyList<ArticleTranslationInput>? translations,
        string? authorId,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        var actor = NormalizeActor(authorId);
        if (actor.IsFailure)
        {
            return Result.Failure<Article>(actor.Error);
        }

        var normalized = NormalizeTranslations(translations);
        if (normalized.IsFailure)
        {
            return Result.Failure<Article>(normalized.Error);
        }

        var now = clock.UtcNow;
        var article = new Article
        {
            Id = Guid.CreateVersion7(),
            Status = nameof(ArticleStatus.Draft),
            Version = 1,
            AuthorId = authorId is null ? actor.Value : authorId.Trim(),
            UpdatedBy = actor.Value,
            CreatedAt = now,
            UpdatedAt = now,
        };

        foreach (var translation in normalized.Value)
        {
            article.Translations.Add(new ArticleTranslation(
                article.Id,
                translation.Locale,
                translation.Slug,
                translation.Title,
                translation.Summary,
                translation.Blocks));
        }

        article.AddRevision("Initial draft", actor.Value, now, bumpVersion: false);
        return Result.Success(article);
    }

    public Result Update(
        IReadOnlyList<ArticleTranslationInput>? translations,
        string? changeSummary,
        string? actorId,
        int? expectedVersion,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue == ArticleStatus.Archived)
        {
            return Result.Failure(Error.Validation("article.archived", "Archived articles cannot be edited; create a new article."));
        }

        var normalized = NormalizeTranslations(translations);
        if (normalized.IsFailure)
        {
            return normalized;
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        var summary = NormalizeChangeSummary(changeSummary, "Content update");
        if (summary.IsFailure)
        {
            return summary;
        }

        var now = clock.UtcNow;
        Translations.Clear();
        foreach (var translation in normalized.Value)
        {
            Translations.Add(new ArticleTranslation(
                Id,
                translation.Locale,
                translation.Slug,
                translation.Title,
                translation.Summary,
                translation.Blocks));
        }

        // Editing live or scheduled content sends it back to draft so a change can never silently
        // alter published content without a new review/publish step.
        Status = nameof(ArticleStatus.Draft);
        ScheduledPublishAt = null;
        PublishedAt = null;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = now;
        AddRevision(summary.Value, actor.Value, now, bumpVersion: false);
        return Result.Success();
    }

    public Result SubmitForReview(string? actorId, int? expectedVersion, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue != ArticleStatus.Draft)
        {
            return InvalidTransition("Only draft articles can be submitted for review.");
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        var now = clock.UtcNow;
        Status = nameof(ArticleStatus.InReview);
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = now;
        return Result.Success();
    }

    public Result Reject(string? actorId, string? reason, int? expectedVersion, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue is not (ArticleStatus.InReview or ArticleStatus.Scheduled))
        {
            return InvalidTransition("Only in-review or scheduled articles can be rejected.");
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        var normalizedReason = NormalizeRejectionReason(reason);
        if (normalizedReason.IsFailure)
        {
            return normalizedReason;
        }

        var now = clock.UtcNow;
        Status = nameof(ArticleStatus.Draft);
        ScheduledPublishAt = null;
        RejectionReason = normalizedReason.Value;
        RejectedBy = actor.Value;
        RejectedAt = now;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = now;
        return Result.Success();
    }

    public Result Publish(string? actorId, int? expectedVersion, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue == ArticleStatus.Scheduled &&
            (ScheduledPublishAt is null || ScheduledPublishAt.Value > clock.UtcNow))
        {
            return Result.Failure(Error.Validation(
                "article.publish.schedule_not_due",
                "The scheduled publication time has not arrived yet."));
        }

        if (StatusValue is not (ArticleStatus.InReview or ArticleStatus.Scheduled))
        {
            return InvalidTransition("Only in-review or due scheduled articles can be published.");
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        var now = clock.UtcNow;
        Status = nameof(ArticleStatus.Published);
        PublishedAt = now;
        ScheduledPublishAt = null;
        RejectionReason = null;
        RejectedBy = null;
        RejectedAt = null;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = now;
        foreach (var translation in Translations)
        {
            Publications.Add(new ArticlePublication(Id, translation.Locale, Version, now, actor.Value));
        }

        return Result.Success();
    }

    public Result SchedulePublish(DateTimeOffset scheduledAt, string? actorId, int? expectedVersion, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue != ArticleStatus.InReview)
        {
            return InvalidTransition("Only in-review articles can be scheduled for publication.");
        }

        var scheduledUtc = scheduledAt.ToUniversalTime();
        var now = clock.UtcNow;
        if (scheduledUtc <= now)
        {
            return Result.Failure(Error.Validation(
                "article.publication.schedule_in_future",
                "Scheduled publication time must be in the future."));
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        Status = nameof(ArticleStatus.Scheduled);
        ScheduledPublishAt = scheduledUtc;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = now;
        RaiseDomainEvent(new ArticlePublishScheduled(Id, scheduledUtc, now));
        return Result.Success();
    }

    public Result CancelScheduledPublish(string? actorId, int? expectedVersion, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue != ArticleStatus.Scheduled || ScheduledPublishAt is null)
        {
            return Result.Failure(Error.Validation(
                "article.publication.not_scheduled",
                "Article has no scheduled publication to cancel."));
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        Status = nameof(ArticleStatus.InReview);
        ScheduledPublishAt = null;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public Result Archive(string? actorId, int? expectedVersion, IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue == ArticleStatus.Archived)
        {
            return InvalidTransition("Article is already archived.");
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        Status = nameof(ArticleStatus.Archived);
        ScheduledPublishAt = null;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public Result RestoreRevision(
        int revisionNumber,
        string? changeSummary,
        string? actorId,
        int? expectedVersion,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        if (CheckVersion(expectedVersion) is { IsFailure: true } versionError)
        {
            return versionError;
        }

        if (StatusValue == ArticleStatus.Archived)
        {
            return Result.Failure(Error.Validation("article.archived", "Archived articles cannot restore revisions."));
        }

        var revision = Revisions.FirstOrDefault(item => item.RevisionNumber == revisionNumber);
        if (revision is null)
        {
            return Result.Failure(Error.NotFound(
                "article.revision_not_found",
                $"Revision {revisionNumber} was not found."));
        }

        var actor = NormalizeActor(actorId);
        if (actor.IsFailure)
        {
            return actor;
        }

        var summary = NormalizeChangeSummary(changeSummary, $"Restored revision {revisionNumber}");
        if (summary.IsFailure)
        {
            return summary;
        }

        var snapshot = ArticleSnapshotCodec.Deserialize(revision.SnapshotJson);
        if (snapshot.Translations.Count == 0)
        {
            return Result.Failure(Error.Validation("article.revision_empty", "The selected revision has no content to restore."));
        }

        var inputs = snapshot.Translations
            .Select(item => new ArticleTranslationInput(item.Locale, item.Slug, item.Title, item.Summary, item.Blocks ?? []))
            .ToList();
        var normalized = NormalizeTranslations(inputs);
        if (normalized.IsFailure)
        {
            return normalized;
        }

        var now = clock.UtcNow;
        Translations.Clear();
        foreach (var translation in normalized.Value)
        {
            Translations.Add(new ArticleTranslation(
                Id,
                translation.Locale,
                translation.Slug,
                translation.Title,
                translation.Summary,
                translation.Blocks));
        }

        // Restoring content takes the article back to an editable draft; it must be reviewed again
        // before publication so a restore can never silently alter live content.
        Status = nameof(ArticleStatus.Draft);
        ScheduledPublishAt = null;
        Version += 1;
        UpdatedBy = actor.Value;
        UpdatedAt = now;
        AddRevision(summary.Value, actor.Value, now, bumpVersion: false);
        return Result.Success();
    }

    private Result? CheckVersion(int? expectedVersion)
    {
        if (expectedVersion is null)
        {
            return Result.Failure(Error.Conflict(
                "article.precondition_required",
                "Updating an article requires the current version precondition (If-Match)."));
        }

        if (expectedVersion.Value != Version)
        {
            return Result.Failure(Error.Conflict(
                "article.version_conflict",
                "The article was modified by another writer. Reload it and retry."));
        }

        return null;
    }

    private static Result InvalidTransition(string message) =>
        Result.Failure(Error.Validation("article.invalid_transition", message));

    private void AddRevision(string changeSummary, string editedBy, DateTimeOffset now, bool bumpVersion)
    {
        if (bumpVersion)
        {
            Version += 1;
            UpdatedAt = now;
        }

        var nextNumber = Revisions.Count == 0 ? 1 : Revisions.Max(item => item.RevisionNumber) + 1;
        Revisions.Add(new ArticleRevision(
            Id,
            nextNumber,
            ArticleSnapshotCodec.Serialize(Translations),
            changeSummary,
            editedBy,
            now));
        PruneRevisions();
    }

    private void PruneRevisions()
    {
        var overflow = Revisions.Count - MaxRetainedRevisions;
        if (overflow <= 0)
        {
            return;
        }

        // Revision 1 is the immutable initial draft and is never pruned; older intermediate
        // revisions are removed first so the newest MaxRetainedRevisions - 1 remain available.
        var removable = Revisions
            .Where(item => item.RevisionNumber != 1)
            .OrderBy(item => item.RevisionNumber)
            .Take(overflow)
            .ToList();
        foreach (var revision in removable)
        {
            Revisions.Remove(revision);
        }
    }

    private static Result<string> NormalizeActor(string? actorId)
    {
        var value = string.IsNullOrWhiteSpace(actorId) ? "system" : actorId.Trim();
        if (value.Length > MaxActorLength)
        {
            return Result.Failure<string>(Error.Validation(
                "article.actor.too_long",
                $"Actor must be at most {MaxActorLength} characters."));
        }

        return Result.Success(value);
    }

    private static Result<string> NormalizeRejectionReason(string? reason)
    {
        var value = (reason ?? string.Empty).Trim();
        if (value.Length == 0)
        {
            return Result.Failure<string>(Error.Validation(
                "article.rejection_reason.required",
                "A rejection reason is required."));
        }

        if (value.Length > MaxRejectionReasonLength)
        {
            return Result.Failure<string>(Error.Validation(
                "article.rejection_reason.too_long",
                $"Rejection reason must be at most {MaxRejectionReasonLength} characters."));
        }

        return Result.Success(value);
    }

    private static Result<string> NormalizeChangeSummary(string? summary, string fallback)
    {
        var value = string.IsNullOrWhiteSpace(summary) ? fallback : summary.Trim();
        if (value.Length > MaxChangeSummaryLength)
        {
            return Result.Failure<string>(Error.Validation(
                "article.change_summary.too_long",
                $"Change summary must be at most {MaxChangeSummaryLength} characters."));
        }

        return Result.Success(value);
    }

    private static Result<List<ArticleTranslationInput>> NormalizeTranslations(
        IReadOnlyList<ArticleTranslationInput>? translations)
    {
        if (translations is null || translations.Count == 0)
        {
            return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                "article.translations.required",
                "At least one localized translation is required."));
        }

        if (translations.Count > 2)
        {
            return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                "article.translations.too_many",
                "At most two translations (fa and en) are supported."));
        }

        var result = new List<ArticleTranslationInput>(translations.Count);
        var locales = new HashSet<string>(StringComparer.Ordinal);
        foreach (var translation in translations)
        {
            if (translation is null)
            {
                return Result.Failure<List<ArticleTranslationInput>>(Error.Validation("article.translation.invalid", "Translation must not be null."));
            }

            var locale = (translation.Locale ?? string.Empty).Trim().ToLowerInvariant();
            if (!SupportedLocales.Contains(locale))
            {
                return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                    "article.locale.invalid",
                    "Locale must be 'fa' or 'en'."));
            }

            if (!locales.Add(locale))
            {
                return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                    "article.locale.duplicate",
                    $"Locale '{locale}' is present more than once."));
            }

            var slug = (translation.Slug ?? string.Empty).Trim().ToLowerInvariant();
            var slugValidation = ValidateSlug(slug);
            if (slugValidation.IsFailure)
            {
                return Result.Failure<List<ArticleTranslationInput>>(slugValidation.Error);
            }

            var title = (translation.Title ?? string.Empty).Trim();
            if (title.Length is < 2 or > MaxTitleLength)
            {
                return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                    "article.title.invalid",
                    $"Title must be between 2 and {MaxTitleLength} characters."));
            }

            var summary = string.IsNullOrWhiteSpace(translation.Summary) ? null : translation.Summary.Trim();
            if ((summary?.Length ?? 0) > MaxSummaryLength)
            {
                return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                    "article.summary.too_long",
                    $"Summary must be at most {MaxSummaryLength} characters."));
            }

            if (translation.Blocks is null || translation.Blocks.Count == 0 || translation.Blocks.Count > MaxBlocks)
            {
                return Result.Failure<List<ArticleTranslationInput>>(Error.Validation(
                    "article.blocks.count",
                    $"An article translation requires between 1 and {MaxBlocks} blocks."));
            }

            var normalizedBlocks = new List<ArticleBlock>(translation.Blocks.Count);
            foreach (var block in translation.Blocks)
            {
                var blockValidation = ArticleBlock.Validate(block);
                if (blockValidation.IsFailure)
                {
                    return Result.Failure<List<ArticleTranslationInput>>(blockValidation.Error);
                }

                normalizedBlocks.Add(block.Normalize());
            }

            result.Add(new ArticleTranslationInput(locale, slug, title, summary, normalizedBlocks));
        }

        return Result.Success(result);
    }

    private static Result ValidateSlug(string slug)
    {
        if (slug.Length is < 2 or > MaxSlugLength)
        {
            return Result.Failure(Error.Validation("article.slug.invalid", $"Slug must be between 2 and {MaxSlugLength} characters."));
        }

        if (slug[0] == '-' || slug[^1] == '-')
        {
            return Result.Failure(Error.Validation("article.slug.invalid", "Slug must not start or end with a hyphen."));
        }

        var previousHyphen = false;
        foreach (var ch in slug)
        {
            if (ch == '-')
            {
                if (previousHyphen)
                {
                    return Result.Failure(Error.Validation("article.slug.invalid", "Slug must not contain consecutive hyphens."));
                }

                previousHyphen = true;
                continue;
            }

            previousHyphen = false;
            if (!(char.IsAsciiLetterLower(ch) || char.IsAsciiDigit(ch)))
            {
                return Result.Failure(Error.Validation(
                    "article.slug.invalid",
                    "Slug must contain only lowercase ASCII letters, digits and single hyphens."));
            }
        }

        if (slug is "admin" or "api" or "new" or "preview" or "revisions" or "manage")
        {
            return Result.Failure(Error.Validation("article.slug.reserved", $"Slug '{slug}' is reserved."));
        }

        return Result.Success();
    }
}

/// <summary>Stable identifiers shared by reading-time metadata and offline pack versioning.</summary>
public static class ArticleReadingMetadata
{
    public static int CountWords(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return 0;
        }

        return text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
    }

    public static (int WordCount, int ReadingMinutes, string Depth) ForTranslations(IEnumerable<ArticleTranslation> translations)
    {
        var words = 0;
        foreach (var translation in translations)
        {
            words += CountWords(translation.Title);
            words += CountWords(translation.Summary);
            foreach (var block in translation.ReadBlocks())
            {
                words += CountWords(block.Text);
                if (block.Items is not null)
                {
                    foreach (var item in block.Items)
                    {
                        words += CountWords(item);
                    }
                }
            }
        }

        var minutes = Math.Max(1, (int)Math.Ceiling(words / 200d));
        var depth = words < 400 ? "short" : words < 1200 ? "medium" : "deep";
        return (words, minutes, depth);
    }
}

/// <summary>Deterministic offline pack identifier: changes whenever any included article version changes.</summary>
public static class OfflinePackVersion
{
    public static string Compute(string locale, IEnumerable<(Guid Id, int Version)> articles)
    {
        var builder = new StringBuilder();
        builder.Append(locale).Append('|');
        foreach (var item in articles.OrderBy(item => item.Id).ThenBy(item => item.Version))
        {
            builder.Append(item.Id.ToString("N")).Append(':').Append(item.Version).Append(';');
        }

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(builder.ToString())))[..12].ToLowerInvariant();
        return $"offline-{locale}-{hash}";
    }
}
