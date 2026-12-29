using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.Content.Application.Articles;
using Velora.Content.Domain.Articles;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

// ---------------------------------------------------------------------------
// Workflow: create → submit → publish, If-Match preconditions, audit
// ---------------------------------------------------------------------------
[DatabaseReset]
public sealed class ContentArticleWorkflowApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(ContentArticleWorkflowApiTests));

    // ---- helpers ----

    private static object[] ValidTranslations(string slug = "integration-guide") => new[]
    {
        new
        {
            locale = "fa",
            slug,
            title = "راهنمای یکپارچه‌سازی",
            summary = "خلاصه‌ای برای آزمون یکپارچه.",
            blocks = new[] { new { type = "paragraph", text = "متن آزمون یکپارچه‌سازی." } },
        },
        new
        {
            locale = "en",
            slug,
            title = "Integration guide",
            summary = "Summary for integration test.",
            blocks = new[] { new { type = "paragraph", text = "Integration test body." } },
        },
    };

    // ---- tests ----

    [DatabaseFact]
    public async Task Full_workflow_create_submit_publish_returns_correct_statuses_and_etag()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        // Create
        var createResp = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations() });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.NotNull(created);
        Assert.Equal(nameof(ArticleStatus.Draft), created!.Status);
        Assert.Equal(1, created.Version);
        var etag1 = createResp.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(etag1));

        // Create duplicate slug → 409
        var dup = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations() });
        Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);

        // GET staff detail
        var getResp = await manager.Client.GetAsync($"/api/v1/content/articles/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);
        var getEtag = getResp.Headers.ETag?.Tag;
        Assert.Equal(etag1, getEtag);

        // Submit for review — missing If-Match → 428
        var missing = await manager.PostJsonAsync(
            $"/api/v1/content/articles/{created.Id}/submit-review", new { });
        Assert.Equal((HttpStatusCode)428, missing.StatusCode);
        AssertProblemCode(missing, "precondition.required");

        // Submit with wrong ETag → 412
        var wrong = await PostWithIfMatch(manager, $"/api/v1/content/articles/{created.Id}/submit-review",
            new { }, "\"wrong-etag\"");
        Assert.Equal(HttpStatusCode.PreconditionFailed, wrong.StatusCode);
        AssertProblemCode(wrong, "precondition.failed");

        // Submit with correct ETag
        var submitResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/submit-review", new { }, etag1!);
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitted = await submitResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.InReview), submitted!.Status);
        Assert.Equal(2, submitted.Version);
        var etag2 = submitResp.Headers.ETag?.Tag;
        Assert.NotEqual(etag1, etag2);

        // GET staff detail to refresh ETag and version (ensure version 2 is persisted)
        var refreshed = await manager.Client.GetAsync($"/api/v1/content/articles/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, refreshed.StatusCode);
        var refreshedEtag = refreshed.Headers.ETag?.Tag;
        Assert.Equal(etag2, refreshedEtag);

        // Publish with correct ETag
        var publishResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/publish", new { }, etag2!);
        Assert.Equal(HttpStatusCode.OK, publishResp.StatusCode);
        var published = await publishResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Published), published!.Status);
        Assert.Equal(3, published.Version);
        Assert.Equal(2, published.Publications.Count);
        Assert.Contains(published.Publications, p => p.Locale == "fa");
        Assert.Contains(published.Publications, p => p.Locale == "en");
        Assert.NotNull(published.PublishedAt);
        var etag3 = publishResp.Headers.ETag?.Tag;

        // Public list exposes the article
        var publicList = await manager.Client.GetAsync("/api/v1/content/articles?locale=en");
        Assert.Equal(HttpStatusCode.OK, publicList.StatusCode);
        var list = await publicList.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.Contains(list!.Items, item => item.Id == created.Id);

        // Public article by slug
        var publicDetail = await manager.Client.GetAsync(
            "/api/v1/content/articles/integration-guide?locale=en");
        Assert.Equal(HttpStatusCode.OK, publicDetail.StatusCode);
        var detail = await publicDetail.Content.ReadFromJsonAsync<PublicArticleDto>();
        Assert.Equal("Integration guide", detail!.Title);
        Assert.Equal("en", detail.Locale);

        // Archive
        var archiveResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/archive", new { }, etag3!);
        Assert.Equal(HttpStatusCode.OK, archiveResp.StatusCode);
        var archived = await archiveResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Archived), archived!.Status);

        // Archived article no longer appears in public list
        var publicAfter = await manager.Client.GetAsync("/api/v1/content/articles?locale=en");
        var listAfter = await publicAfter.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.DoesNotContain(listAfter!.Items, item => item.Id == created.Id);
    }

    [DatabaseFact]
    public async Task Reject_returns_to_draft_and_schedule_cancel_returns_to_in_review()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var createResp = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations("reject-test") });
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag1 = createResp.Headers.ETag?.Tag;

        var submitResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created!.Id}/submit-review", new { }, etag1!);
        var submitted = await submitResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag2 = submitResp.Headers.ETag?.Tag;

        // Reject without a reason is rejected and leaves the article untouched.
        var missingReason = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/reject", new { reason = "   " }, etag2!);
        Assert.Equal(HttpStatusCode.BadRequest, missingReason.StatusCode);
        AssertProblemCode(missingReason, "article.rejection_reason.required");

        // Reject → Draft with structured editorial reason
        var rejectResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/reject",
            new { reason = "  Add a dated source for the ownership cost claim.  " }, etag2!);
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);
        var rejected = await rejectResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Draft), rejected!.Status);
        Assert.Equal("Add a dated source for the ownership cost claim.", rejected.RejectionReason);
        Assert.False(string.IsNullOrWhiteSpace(rejected.RejectedBy));
        Assert.NotNull(rejected.RejectedAt);
        var etag3 = rejectResp.Headers.ETag?.Tag;

        // Re-submit and schedule
        var submitResp2 = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/submit-review", new { }, etag3!);
        var etag4 = submitResp2.Headers.ETag?.Tag;

        var future = DateTimeOffset.UtcNow.AddHours(2).ToString("o");
        var schedResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/schedule",
            new { scheduledAt = future }, etag4!);
        Assert.Equal(HttpStatusCode.OK, schedResp.StatusCode);
        var scheduled = await schedResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Scheduled), scheduled!.Status);
        Assert.NotNull(scheduled.ScheduledPublishAt);
        var etag5 = schedResp.Headers.ETag?.Tag;

        // Cancel schedule → InReview
        var cancelResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/schedule/cancel", new { }, etag5!);
        Assert.Equal(HttpStatusCode.OK, cancelResp.StatusCode);
        var cancelled = await cancelResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.InReview), cancelled!.Status);
        Assert.Null(cancelled.ScheduledPublishAt);
        Assert.Equal("Add a dated source for the ownership cost claim.", cancelled.RejectionReason);
        var etag6 = cancelResp.Headers.ETag?.Tag;

        // Publishing clears the rejection notice.
        var publishResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/publish", new { }, etag6!);
        Assert.Equal(HttpStatusCode.OK, publishResp.StatusCode);
        var published = await publishResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Published), published!.Status);
        Assert.Null(published.RejectionReason);
        Assert.Null(published.RejectedBy);
        Assert.Null(published.RejectedAt);
    }

    [DatabaseFact]
    public async Task Public_list_search_filters_published_articles_in_the_requested_locale()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);
        var translations = new[]
        {
            new
            {
                locale = "fa",
                slug = "searchable-guide",
                title = "راهنمای ترمزگیری",
                summary = "خلاصه",
                blocks = new[] { new { type = "paragraph", text = "متن" } },
            },
            new
            {
                locale = "en",
                slug = "searchable-guide",
                title = "Braking distance checklist",
                summary = "How to measure stopping distance.",
                blocks = new[] { new { type = "paragraph", text = "Body" } },
            },
        };
        var createResp = await manager.PostJsonAsync("/api/v1/content/articles", new { translations });
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag1 = createResp.Headers.ETag?.Tag;
        var submitResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created!.Id}/submit-review", new { }, etag1!);
        var etag2 = submitResp.Headers.ETag?.Tag;
        var publishResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/publish", new { }, etag2!);
        Assert.Equal(HttpStatusCode.OK, publishResp.StatusCode);

        var english = await manager.Client.GetAsync("/api/v1/content/articles?locale=en&search=braking");
        var englishList = await english.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.Contains(englishList!.Items, item => item.Id == created.Id);

        var wrongLocale = await manager.Client.GetAsync("/api/v1/content/articles?locale=fa&search=braking");
        var wrongLocaleList = await wrongLocale.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.DoesNotContain(wrongLocaleList!.Items, item => item.Id == created.Id);

        var persian = await manager.Client.GetAsync("/api/v1/content/articles?locale=fa&search=ترمزگیری");
        var persianList = await persian.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.Contains(persianList!.Items, item => item.Id == created.Id);

        var none = await manager.Client.GetAsync("/api/v1/content/articles?locale=en&search=zzzz-no-match");
        var noneList = await none.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.DoesNotContain(noneList!.Items, item => item.Id == created.Id);
    }

    [DatabaseFact]
    public async Task Revisions_list_diff_and_restore_work_end_to_end()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var createResp = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations("revision-test") });
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag1 = createResp.Headers.ETag?.Tag;

        // Update to get a second revision
        var updateResp = await PatchWithIfMatch(manager,
            $"/api/v1/content/articles/{created!.Id}",
            new
            {
                translations = new[]
                {
                    new
                    {
                        locale = "en", slug = "revision-test", title = "Revised title",
                        summary = "New summary",
                        blocks = new[] { new { type = "paragraph", text = "Revised body." } },
                    },
                },
                changeSummary = "Revised content",
            }, etag1!);
        var updated = await updateResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag2 = updateResp.Headers.ETag?.Tag;

        // List revisions
        var revResp = await manager.Client.GetAsync(
            $"/api/v1/content/articles/{created.Id}/revisions");
        Assert.Equal(HttpStatusCode.OK, revResp.StatusCode);
        var revisions = await revResp.Content.ReadFromJsonAsync<List<ArticleRevisionDto>>();
        Assert.Equal(2, revisions!.Count);

        // Diff revision 2 against 1
        var diffResp = await manager.Client.GetAsync(
            $"/api/v1/content/articles/{created.Id}/revisions/2/diff?againstRevision=1");
        Assert.Equal(HttpStatusCode.OK, diffResp.StatusCode);
        var diff = await diffResp.Content.ReadFromJsonAsync<ArticleDiffDto>();
        Assert.Equal(1, diff!.FromRevision);
        Assert.Equal(2, diff.ToRevision);
        Assert.Contains(diff.Changes, c => c.Locale == "en" && c.Field == "title");

        // Restore revision 1
        var restoreResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/revisions/1/restore",
            new { changeSummary = "Restore to original" }, etag2!);
        Assert.Equal(HttpStatusCode.OK, restoreResp.StatusCode);
        var restored = await restoreResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Draft), restored!.Status);
        // Title back to original en translation
        var enTitle = restored.Translations.FirstOrDefault(t => t.Locale == "en")?.Title;
        Assert.Equal("Integration guide", enTitle);
        Assert.Equal(3, restored.Revisions.Count);
    }

    [DatabaseFact]
    public async Task Update_requires_if_match_and_records_new_revision()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var createResp = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations("update-test") });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.NotNull(created);
        var etag1 = createResp.Headers.ETag?.Tag;

        var updateBody = new
        {
            translations = new[]
            {
                new
                {
                    locale = "fa",
                    slug = "update-test",
                    title = "عنوان به‌روزشده",
                    summary = "خلاصه تازه",
                    blocks = new[] { new { type = "paragraph", text = "متن تازه." } },
                },
                new
                {
                    locale = "en",
                    slug = "update-test",
                    title = "Updated title",
                    summary = "Fresh summary",
                    blocks = new[] { new { type = "paragraph", text = "Updated body." } },
                },
            },
            changeSummary = "Editorial update",
        };

        // Missing If-Match → 428
        var missingReq = new HttpRequestMessage(
            new HttpMethod("PATCH"),
            $"/api/v1/content/articles/{created!.Id}")
        {
            Content = JsonContent.Create(updateBody),
        };
        missingReq.Headers.Add("X-CSRF-TOKEN", await manager.RefreshCsrfAsync());
        missingReq.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        var missingResp = await manager.Client.SendAsync(missingReq);
        Assert.Equal((HttpStatusCode)428, missingResp.StatusCode);
        AssertProblemCode(missingResp, "precondition.required");

        // Wrong ETag → 412
        var wrong = await PatchWithIfMatch(
            manager, $"/api/v1/content/articles/{created.Id}", updateBody, "\"wrong-etag\"");
        Assert.Equal(HttpStatusCode.PreconditionFailed, wrong.StatusCode);
        AssertProblemCode(wrong, "precondition.failed");

        // Correct ETag → 200, version increments and a second revision is recorded
        var updateResp = await PatchWithIfMatch(
            manager, $"/api/v1/content/articles/{created.Id}", updateBody, etag1!);
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);
        var updated = await updateResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.NotNull(updated);
        Assert.Equal(nameof(ArticleStatus.Draft), updated!.Status);
        Assert.Equal(2, updated.Version);
        Assert.Equal(2, updated.Revisions.Count);
        Assert.Equal("Editorial update", updated.Revisions[0].ChangeSummary);
        Assert.Contains(updated.Translations, t => t.Locale == "en" && t.Title == "Updated title");
        var etag2 = updateResp.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(etag2));
        Assert.NotEqual(etag1, etag2);

        // Stale ETag is rejected (412) and never overwrites silently
        var stale = await PatchWithIfMatch(
            manager, $"/api/v1/content/articles/{created.Id}", updateBody, etag1!);
        Assert.Equal(HttpStatusCode.PreconditionFailed, stale.StatusCode);
        AssertProblemCode(stale, "precondition.failed");

        // GET reflects persisted version and ETag
        var getResp = await manager.Client.GetAsync($"/api/v1/content/articles/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);
        Assert.Equal(etag2, getResp.Headers.ETag?.Tag);
        var fetched = await getResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(2, fetched!.Version);
        Assert.Equal("Updated title", fetched.Translations.First(t => t.Locale == "en").Title);
    }

    [DatabaseFact]
    public async Task Preview_accessible_to_staff_and_not_public_before_publish()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var createResp = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations("preview-test") });
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();

        // Staff can preview a draft
        var previewResp = await manager.Client.GetAsync(
            $"/api/v1/content/articles/{created!.Id}/preview");
        Assert.Equal(HttpStatusCode.OK, previewResp.StatusCode);

        // Anonymous cannot preview
        using var anon = _factory.CreateSecureClient();
        var anonPreview = await anon.GetAsync(
            $"/api/v1/content/articles/{created.Id}/preview");
        Assert.Equal(HttpStatusCode.Unauthorized, anonPreview.StatusCode);

        // Draft does not appear in public list
        var publicList = await anon.GetAsync("/api/v1/content/articles?locale=en");
        var list = await publicList.Content.ReadFromJsonAsync<PagedResult<PublicArticleSummaryDto>>();
        Assert.DoesNotContain(list!.Items, item => item.Id == created.Id);

        // Draft is not accessible by public slug
        var publicSlug = await anon.GetAsync("/api/v1/content/articles/preview-test?locale=en");
        Assert.Equal(HttpStatusCode.NotFound, publicSlug.StatusCode);
    }

    [DatabaseFact]
    public async Task Offline_pack_contains_published_articles_with_version_and_expiry()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        // Seed and publish two articles
        foreach (var slug in new[] { "offline-a", "offline-b" })
        {
            var c = await manager.PostJsonAsync("/api/v1/content/articles",
                new { translations = ValidTranslations(slug) });
            var art = await c.Content.ReadFromJsonAsync<ArticleDto>();
            var e1 = c.Headers.ETag?.Tag;
            var s = await PostWithIfMatch(manager,
                $"/api/v1/content/articles/{art!.Id}/submit-review", new { }, e1!);
            var e2 = s.Headers.ETag?.Tag;
            await PostWithIfMatch(manager,
                $"/api/v1/content/articles/{art.Id}/publish", new { }, e2!);
        }

        // Authenticated callers get a private cache entry; anonymous callers get the public pack.
        var pack = await manager.Client.GetAsync("/api/v1/content/offline-pack?locale=en");
        Assert.Equal(HttpStatusCode.OK, pack.StatusCode);
        var authenticatedCacheControl = pack.Headers.CacheControl?.ToString() ?? string.Empty;
        Assert.Contains("private", authenticatedCacheControl);
        Assert.Contains("max-age=60", authenticatedCacheControl);

        using var anonymous = _factory.CreateClient();
        var publicPack = await anonymous.GetAsync("/api/v1/content/offline-pack?locale=en");
        Assert.Equal(HttpStatusCode.OK, publicPack.StatusCode);
        var publicCacheControl = publicPack.Headers.CacheControl?.ToString() ?? string.Empty;
        Assert.Contains("public", publicCacheControl);
        Assert.Contains("max-age=60", publicCacheControl);

        var dto = await pack.Content.ReadFromJsonAsync<OfflinePackDto>();
        Assert.NotNull(dto);
        Assert.True(dto!.Articles.Count >= 2);
        Assert.True(dto.ExpiresAt > dto.GeneratedAt);
        Assert.StartsWith("offline-en-", dto.Version);

        // Second call returns same pack version (content unchanged)
        var pack2 = await manager.Client.GetAsync("/api/v1/content/offline-pack?locale=en");
        var dto2 = await pack2.Content.ReadFromJsonAsync<OfflinePackDto>();
        Assert.Equal(dto.Version, dto2!.Version);
    }

    [DatabaseFact]
    public async Task Permissions_content_editor_cannot_publish_anonymous_cannot_read_staff_list()
    {
        await using var editor = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        // Editor can create
        var createResp = await editor.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations("perm-test") });
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag1 = createResp.Headers.ETag?.Tag;

        // Editor can submit
        var submitResp = await PostWithIfMatch(editor,
            $"/api/v1/content/articles/{created!.Id}/submit-review", new { }, etag1!);
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var etag2 = submitResp.Headers.ETag?.Tag;

        // Editor cannot publish (needs publish action on Content)
        // GET to refresh ETag and ensure version is persisted
        var getResp = await manager.Client.GetAsync($"/api/v1/content/articles/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, getResp.StatusCode);

        var editorPublish = await PostWithIfMatch(editor,
            $"/api/v1/content/articles/{created.Id}/publish", new { }, etag2!);
        Assert.Equal(HttpStatusCode.Forbidden, editorPublish.StatusCode);

        // Manager can publish
        var managerPublish = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/publish", new { }, etag2!);
        Assert.Equal(HttpStatusCode.OK, managerPublish.StatusCode);

        // Anonymous cannot access staff list
        using var anon = _factory.CreateSecureClient();
        var anonList = await anon.GetAsync("/api/v1/content/admin/articles");
        Assert.Equal(HttpStatusCode.Unauthorized, anonList.StatusCode);

        // Customer cannot access staff list
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        var customerList = await customer.Client.GetAsync("/api/v1/content/admin/articles");
        Assert.Equal(HttpStatusCode.Forbidden, customerList.StatusCode);
    }

    [DatabaseFact]
    public async Task Scheduled_publish_outbox_handler_publishes_when_due()
    {
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.ContentManager);

        var createResp = await manager.PostJsonAsync(
            "/api/v1/content/articles",
            new { translations = ValidTranslations("scheduled-outbox-test") });
        var created = await createResp.Content.ReadFromJsonAsync<ArticleDto>();
        var etag1 = createResp.Headers.ETag?.Tag;

        var submitResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created!.Id}/submit-review", new { }, etag1!);
        var etag2 = submitResp.Headers.ETag?.Tag;

        // Schedule 1 second in the future
        var scheduledAt = DateTimeOffset.UtcNow.AddSeconds(1).ToString("o");
        var schedResp = await PostWithIfMatch(manager,
            $"/api/v1/content/articles/{created.Id}/schedule",
            new { scheduledAt }, etag2!);
        Assert.Equal(HttpStatusCode.OK, schedResp.StatusCode);
        var scheduled = await schedResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Scheduled), scheduled!.Status);

        // Outbox handler is triggered directly (relay is disabled in test; ADR-019 isolated scope)
        await Task.Delay(1200);
        using var scope = _factory.Services.CreateScope();
        var handler = scope.ServiceProvider
            .GetRequiredService<Velora.Content.Infrastructure.ArticleScheduledPublishOutboxHandler>();
        var item = new Velora.BuildingBlocks.Application.OutboxRelayItem(
            created.Id,
            "content",
            nameof(Velora.Content.Domain.Articles.Events.ArticlePublishScheduled),
            System.Text.Json.JsonSerializer.Serialize(new { articleId = created.Id.ToString() }),
            DateTimeOffset.UtcNow,
            1,
            null,
            null);
        await handler.HandleAsync(item, default);

        var afterResp = await manager.Client.GetAsync(
            $"/api/v1/content/articles/{created.Id}");
        var after = await afterResp.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal(nameof(ArticleStatus.Published), after!.Status);
    }

    // ---- helpers ----

    private static async Task<HttpResponseMessage> PostWithIfMatch(
        TestAuth auth, string path, object body, string ifMatch)
    {
        var request = new System.Net.Http.HttpRequestMessage(System.Net.Http.HttpMethod.Post, path)
        {
            Content = System.Net.Http.Json.JsonContent.Create(body),
        };
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        request.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        return await auth.Client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> PatchWithIfMatch(
        TestAuth auth, string path, object body, string ifMatch)
    {
        var request = new System.Net.Http.HttpRequestMessage(
            new System.Net.Http.HttpMethod("PATCH"), path)
        {
            Content = System.Net.Http.Json.JsonContent.Create(body),
        };
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        request.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        return await auth.Client.SendAsync(request);
    }

    private static void AssertProblemCode(HttpResponseMessage response, string expectedCode)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var doc = JsonDocument.Parse(
            response.Content.ReadAsStringAsync().GetAwaiter().GetResult());
        Assert.Equal(expectedCode, doc.RootElement.GetProperty("code").GetString());
    }

    public ValueTask DisposeAsync()
    {
        _factory.Dispose();
        return ValueTask.CompletedTask;
    }
}
