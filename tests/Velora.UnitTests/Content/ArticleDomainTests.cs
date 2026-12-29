using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Application.Articles;
using Velora.Content.Domain.Articles;

namespace Velora.UnitTests.Content;

public sealed class ArticleDomainTests
{
    private sealed class FixedClock(DateTimeOffset now) : IClock
    {
        public DateTimeOffset UtcNow { get; set; } = now;
    }

    private static readonly DateTimeOffset Now = new(2026, 12, 26, 9, 0, 0, TimeSpan.Zero);

    private static List<ArticleTranslationInput> ValidTranslations(string slug = "sample-guide") =>
    [
        new(
            "fa",
            slug,
            "راهنمای نمونه",
            "خلاصه‌ی نمونه",
            [new ArticleBlock("paragraph", "متن نمونه برای آزمون.")]),
        new(
            "en",
            slug,
            "Sample guide",
            "Sample summary",
            [
                new ArticleBlock("paragraph", "Sample body text."),
                new ArticleBlock("heading", "Section", Level: 2),
                new ArticleBlock("list", Items: ["one", "two"]),
                new ArticleBlock("quote", "Evidence without a source is only a claim."),
            ]),
    ];

    [Fact]
    public void Create_starts_as_draft_with_initial_revision_and_same_slug_allowed_per_locale()
    {
        var clock = new FixedClock(Now);

        var created = Article.Create(ValidTranslations(), "editor-1", clock);

        Assert.True(created.IsSuccess, created.Error?.Message);
        var article = created.Value;
        Assert.Equal(nameof(ArticleStatus.Draft), article.Status);
        Assert.Equal(1, article.Version);
        Assert.Equal("editor-1", article.AuthorId);
        Assert.Equal(2, article.Translations.Count);
        var revision = Assert.Single(article.Revisions);
        Assert.Equal(1, revision.RevisionNumber);
        Assert.Equal("Initial draft", revision.ChangeSummary);
        Assert.Empty(article.Publications);
    }

    [Theory]
    [InlineData("")]
    [InlineData("-bad")]
    [InlineData("bad-")]
    [InlineData("bad--slug")]
    [InlineData("space slug")]
    [InlineData("admin")]
    [InlineData("preview")]
    public void Slug_validation_rejects_unsafe_or_reserved_slugs(string slug)
    {
        var created = Article.Create(
            [new ArticleTranslationInput("en", slug, "Title", null, [new ArticleBlock("paragraph", "body")])],
            "editor-1",
            new FixedClock(Now));

        Assert.True(created.IsFailure);
        Assert.Equal(ErrorType.Validation, created.Error.Type);
        Assert.StartsWith("article.slug.", created.Error.Code);
    }

    [Fact]
    public void Block_validation_allowlists_types_and_rejects_raw_or_unsafe_content()
    {
        var scriptBlock = ArticleBlock.Validate(new ArticleBlock("script", "<script>alert(1)</script>"));
        Assert.True(scriptBlock.IsFailure);

        var badHeading = ArticleBlock.Validate(new ArticleBlock("heading", "Title", Level: 1));
        Assert.True(badHeading.IsFailure);

        var badImageScheme = ArticleBlock.Validate(new ArticleBlock("image", MediaUrl: "javascript:alert(1)", MediaAlt: "x"));
        Assert.True(badImageScheme.IsFailure);

        var dataUri = ArticleBlock.Validate(new ArticleBlock("image", MediaUrl: "data:image/png;base64,AAAA", MediaAlt: "x"));
        Assert.True(dataUri.IsFailure);

        var missingAlt = ArticleBlock.Validate(new ArticleBlock("image", MediaUrl: "https://example.com/a.webp"));
        Assert.True(missingAlt.IsFailure);

        var okHttps = ArticleBlock.Validate(new ArticleBlock("image", MediaUrl: "https://cdn.example.com/a.webp", MediaAlt: "A car"));
        Assert.True(okHttps.IsSuccess);

        var okLocal = ArticleBlock.Validate(new ArticleBlock("image", MediaUrl: "/media/processed/abc.webp", MediaAlt: "A car"));
        Assert.True(okLocal.IsSuccess);

        var traversal = ArticleBlock.Validate(new ArticleBlock("image", MediaUrl: "/media/processed/../secret.txt", MediaAlt: "x"));
        Assert.True(traversal.IsFailure);

        var emptyList = ArticleBlock.Validate(new ArticleBlock("list", Items: []));
        Assert.True(emptyList.IsFailure);
    }

    [Fact]
    public void Create_rejects_invalid_translations_and_duplicate_locales()
    {
        var noBlocks = Article.Create(
            [new ArticleTranslationInput("en", "valid-slug", "Title", null, [])],
            "editor",
            new FixedClock(Now));
        Assert.True(noBlocks.IsFailure);

        var duplicateLocale = Article.Create(
            [
                new ArticleTranslationInput("en", "first-slug", "Title", null, [new ArticleBlock("paragraph", "a")]),
                new ArticleTranslationInput("en", "second-slug", "Title", null, [new ArticleBlock("paragraph", "b")]),
            ],
            "editor",
            new FixedClock(Now));
        Assert.True(duplicateLocale.IsFailure);
        Assert.Equal("article.locale.duplicate", duplicateLocale.Error.Code);

        var unsupportedLocale = Article.Create(
            [new ArticleTranslationInput("fr", "valid-slug", "Title", null, [new ArticleBlock("paragraph", "a")])],
            "editor",
            new FixedClock(Now));
        Assert.True(unsupportedLocale.IsFailure);
        Assert.Equal("article.locale.invalid", unsupportedLocale.Error.Code);
    }

    [Fact]
    public void Workflow_requires_preconditions_and_publish_records_publications_per_locale()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;

        var noPrecondition = article.SubmitForReview("editor", null, clock);
        Assert.True(noPrecondition.IsFailure);
        Assert.Equal(ErrorType.Conflict, noPrecondition.Error.Type);

        var stale = article.SubmitForReview("editor", 99, clock);
        Assert.True(stale.IsFailure);
        Assert.Equal(ErrorType.Conflict, stale.Error.Type);

        Assert.True(article.SubmitForReview("editor", 1, clock).IsSuccess);
        Assert.Equal(nameof(ArticleStatus.InReview), article.Status);
        Assert.Equal(2, article.Version);

        // InReview cannot be published by the same simple step with the old version.
        var publishStale = article.Publish("manager", 1, clock);
        Assert.True(publishStale.IsFailure);

        Assert.True(article.Publish("manager", 2, clock).IsSuccess);
        Assert.Equal(nameof(ArticleStatus.Published), article.Status);
        Assert.Equal(3, article.Version);
        Assert.Equal(2, article.Publications.Count);
        Assert.Contains(article.Publications, p => p.Locale == "fa" && p.Version == 3);
        Assert.Contains(article.Publications, p => p.Locale == "en" && p.Version == 3);

        // Editing published content sends it back to draft and requires review again.
        var updated = article.Update(ValidTranslations("sample-guide"), "Updated title", "editor", 3, clock);
        Assert.True(updated.IsSuccess, updated.Error?.Message);
        Assert.Equal(nameof(ArticleStatus.Draft), article.Status);
        Assert.Null(article.PublishedAt);
        Assert.Equal(4, article.Version);
        Assert.Equal(2, article.Revisions.Count);
    }

    [Fact]
    public void Editing_published_content_changes_title_and_returns_to_draft()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        article.SubmitForReview("editor", 1, clock);
        article.Publish("manager", 2, clock);

        var translations = ValidTranslations();
        translations[1] = new ArticleTranslationInput(
            "en", "sample-guide", "Revised guide title", "New summary",
            [new ArticleBlock("paragraph", "Revised body.")]);
        var updated = article.Update(translations, "Updated title", "editor", 3, clock);

        Assert.True(updated.IsSuccess);
        Assert.Equal(nameof(ArticleStatus.Draft), article.Status);
        Assert.Equal("Revised guide title", article.Translations.Single(t => t.Locale == "en").Title);
        Assert.Equal(2, article.Revisions.Count);
    }

    [Fact]
    public void Archived_article_is_terminal_for_edits_and_restore()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;

        Assert.True(article.Archive("manager", 1, clock).IsSuccess);
        Assert.Equal(nameof(ArticleStatus.Archived), article.Status);
        Assert.True(article.Update(ValidTranslations(), "edit", "editor", 2, clock).IsFailure);
        Assert.True(article.RestoreRevision(1, null, "editor", 2, clock).IsFailure);
        Assert.True(article.Archive("manager", 2, clock).IsFailure);
    }

    [Fact]
    public void Schedule_requires_in_review_future_time_and_can_be_cancelled()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;

        var draftSchedule = article.SchedulePublish(Now.AddHours(1), "editor", 1, clock);
        Assert.True(draftSchedule.IsFailure);

        article.SubmitForReview("editor", 1, clock);
        var past = article.SchedulePublish(Now.AddMinutes(-1), "editor", 2, clock);
        Assert.True(past.IsFailure);
        Assert.Equal("article.publication.schedule_in_future", past.Error.Code);

        var future = Now.AddHours(2);
        var scheduled = article.SchedulePublish(future, "manager", 2, clock);
        Assert.True(scheduled.IsSuccess);
        Assert.Equal(nameof(ArticleStatus.Scheduled), article.Status);
        Assert.Equal(future, article.ScheduledPublishAt);
        Assert.Equal(3, article.Version);
        var scheduledEvent = Assert.IsType<Velora.Content.Domain.Articles.Events.ArticlePublishScheduled>(
            Assert.Single(article.DomainEvents));
        Assert.Equal(article.Id, scheduledEvent.ArticleId);
        Assert.Equal(future, scheduledEvent.ScheduledAt);

        // Before the due instant a scheduled publish is rejected.
        var early = article.Publish("manager", 3, clock);
        Assert.True(early.IsFailure);
        Assert.Equal("article.publish.schedule_not_due", early.Error.Code);

        var cancelled = article.CancelScheduledPublish("manager", 3, clock);
        Assert.True(cancelled.IsSuccess);
        Assert.Equal(nameof(ArticleStatus.InReview), article.Status);
        Assert.Null(article.ScheduledPublishAt);

        clock.UtcNow = future.AddMinutes(1);
        var due = article.Publish("manager", 4, clock);
        Assert.True(due.IsSuccess);
        Assert.Equal(nameof(ArticleStatus.Published), article.Status);
        Assert.Equal(1, article.Publications.Count(p => p.Locale == "en"));
    }

    [Fact]
    public void Reject_requires_reason_records_metadata_and_publish_clears_it()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        Assert.True(article.SubmitForReview("editor", 1, clock).IsSuccess);

        var missing = article.Reject("manager", "   ", 2, clock);
        Assert.True(missing.IsFailure);
        Assert.Equal("article.rejection_reason.required", missing.Error.Code);
        Assert.Equal(nameof(ArticleStatus.InReview), article.Status);

        var tooLong = article.Reject("manager", new string('x', Article.MaxRejectionReasonLength + 1), 2, clock);
        Assert.True(tooLong.IsFailure);
        Assert.Equal("article.rejection_reason.too_long", tooLong.Error.Code);

        var rejected = article.Reject("manager", "  Add a dated source for the depreciation claim.  ", 2, clock);
        Assert.True(rejected.IsSuccess, rejected.Error?.Message);
        Assert.Equal(nameof(ArticleStatus.Draft), article.Status);
        Assert.Equal("Add a dated source for the depreciation claim.", article.RejectionReason);
        Assert.Equal("manager", article.RejectedBy);
        Assert.Equal(Now, article.RejectedAt);
        Assert.Equal(3, article.Version);

        // The reason stays visible while the draft is resubmitted and only clears on publish.
        Assert.True(article.SubmitForReview("editor", 3, clock).IsSuccess);
        Assert.Equal("Add a dated source for the depreciation claim.", article.RejectionReason);
        Assert.True(article.Publish("manager", 4, clock).IsSuccess);
        Assert.Null(article.RejectionReason);
        Assert.Null(article.RejectedBy);
        Assert.Null(article.RejectedAt);
    }

    [Fact]
    public void Revision_retention_keeps_initial_revision_and_newest_revisions()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        var updates = Article.MaxRetainedRevisions + 5;
        for (var index = 1; index <= updates; index++)
        {
            var changed = ValidTranslations();
            changed[1] = new ArticleTranslationInput(
                "en", "sample-guide", $"Changed title {index}", "Sample summary",
                [new ArticleBlock("paragraph", $"Changed body {index}.")]);
            var result = article.Update(changed, $"Edit {index}", "editor", article.Version, clock);
            Assert.True(result.IsSuccess, result.Error?.Message);
        }

        Assert.Equal(Article.MaxRetainedRevisions, article.Revisions.Count);
        Assert.Contains(article.Revisions, revision => revision.RevisionNumber == 1);
        Assert.DoesNotContain(article.Revisions, revision => revision.RevisionNumber == 2);
        Assert.Equal(1 + updates, article.Revisions.Max(revision => revision.RevisionNumber));
        Assert.Contains(article.Revisions, revision => revision.RevisionNumber == 1 + updates - 10);
        Assert.True(article.RestoreRevision(1, "Restore original", "editor", article.Version, clock).IsSuccess);
        Assert.Equal("Sample guide", article.Translations.Single(t => t.Locale == "en").Title);
    }

    [Fact]
    public void Revisions_support_diff_against_previous_and_explicit_baseline()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        var changed = ValidTranslations();
        changed[1] = new ArticleTranslationInput(
            "en", "sample-guide", "Changed title", "Changed summary",
            [new ArticleBlock("paragraph", "Changed body."), new ArticleBlock("callout", "Note", Label: "Tip")]);
        Assert.True(article.Update(changed, "Second draft", "editor", 1, clock).IsSuccess);

        var first = article.Revisions.Single(r => r.RevisionNumber == 1);
        var second = article.Revisions.Single(r => r.RevisionNumber == 2);
        var diff = ArticleDiffCalculator.Diff(first, second);

        Assert.Equal(1, diff.FromRevision);
        Assert.Equal(2, diff.ToRevision);
        Assert.Contains(diff.Changes, c => c.Locale == "en" && c.Field == "title" && c.Before == "Sample guide" && c.After == "Changed title");
        Assert.Contains(diff.Changes, c => c.Locale == "en" && c.Field == "summary");
        Assert.Contains(diff.Changes, c => c.Locale == "en" && c.Field == "blocks[0]");
        Assert.Contains(diff.Changes, c => c.Locale == "en" && c.Field == "blocks[1]");
        Assert.DoesNotContain(diff.Changes, c => c.Locale == "fa");

        // A revision with no changes yields an empty diff.
        var emptyDiff = ArticleDiffCalculator.Diff(second, second);
        Assert.Empty(emptyDiff.Changes);
    }

    [Fact]
    public void Restore_revision_returns_draft_with_old_content_and_new_revision()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        var changed = ValidTranslations();
        changed[1] = new ArticleTranslationInput(
            "en", "sample-guide", "Changed title", "Changed summary",
            [new ArticleBlock("paragraph", "Changed body.")]);
        article.Update(changed, "Change", "editor", 1, clock);
        article.SubmitForReview("editor", 2, clock);
        article.Publish("manager", 3, clock);

        var restored = article.RestoreRevision(1, "Restore original", "editor", 4, clock);

        Assert.True(restored.IsSuccess, restored.Error?.Message);
        Assert.Equal(nameof(ArticleStatus.Draft), article.Status);
        Assert.Equal("Sample guide", article.Translations.Single(t => t.Locale == "en").Title);
        Assert.Equal(3, article.Revisions.Count);
        Assert.Equal(3, article.Revisions.Max(r => r.RevisionNumber));
        Assert.Equal("Restore original", article.Revisions.Single(r => r.RevisionNumber == 3).ChangeSummary);
        Assert.Equal(5, article.Version);

        var missing = article.RestoreRevision(99, null, "editor", 5, clock);
        Assert.True(missing.IsFailure);
        Assert.Equal(ErrorType.NotFound, missing.Error.Type);
    }

    [Fact]
    public void Reading_metadata_counts_words_and_depth()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        var translation = article.Translations.Single(t => t.Locale == "en");

        var (words, minutes, depth) = ArticleReadingMetadata.ForTranslations([translation]);

        Assert.True(words >= 8);
        Assert.Equal(1, minutes);
        Assert.Equal("short", depth);
        Assert.Equal(0, ArticleReadingMetadata.CountWords("   "));
    }

    [Fact]
    public void Offline_pack_version_is_deterministic_and_changes_with_content_version()
    {
        var id = Guid.Parse("0190f9f0-0000-7000-8000-000000000001");
        var other = Guid.Parse("0190f9f0-0000-7000-8000-000000000002");
        var first = OfflinePackVersion.Compute("fa", [(id, 1), (other, 2)]);
        var second = OfflinePackVersion.Compute("fa", [(other, 2), (id, 1)]);
        var third = OfflinePackVersion.Compute("fa", [(id, 2), (other, 2)]);
        var english = OfflinePackVersion.Compute("en", [(id, 1), (other, 2)]);

        Assert.Equal(first, second);
        Assert.NotEqual(first, third);
        Assert.NotEqual(first, english);
        Assert.StartsWith("offline-fa-", first);
        Assert.Matches("^offline-fa-[0-9a-f]{12}$", first);
        Assert.StartsWith("offline-en-", english);
    }

    [Fact]
    public void Snapshot_serialization_is_deterministic_across_translation_order()
    {
        var clock = new FixedClock(Now);
        var article = Article.Create(ValidTranslations(), "editor", clock).Value;
        var snapshot = ArticleSnapshotCodec.Serialize(article.Translations);
        var reversed = ArticleSnapshotCodec.Serialize(article.Translations.AsEnumerable().Reverse());

        Assert.Equal(snapshot, reversed);
        var roundTrip = ArticleSnapshotCodec.Deserialize(snapshot);
        Assert.Equal(2, roundTrip.Translations.Count);
        Assert.Equal("en", roundTrip.Translations[0].Locale);
        Assert.Empty(ArticleSnapshotCodec.Deserialize("not-json-at-all-is-null").Translations);
    }
}
