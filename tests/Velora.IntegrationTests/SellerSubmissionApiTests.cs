using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Infrastructure;
using Velora.Commerce.Application.SellerSubmissions;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// I-20 seller submission API against real PostgreSQL and the applied
/// <c>20261229094022_AddSellerSubmissions</c> migration: private photo staging, owner-scoped
/// submission, optimistic concurrency (ETag/If-Match), staff review with required reason,
/// anti-IDOR and the ADR-006 guarantee that approval never creates a public listing.
/// </summary>
[DatabaseReset]
public sealed class SellerSubmissionApiTests : IAsyncDisposable
{
    private const string OwnerBase = "/api/v1/commerce/seller";
    private const string StaffBase = "/api/v1/commerce/staff/seller-submissions";

    // Real 64x48 PNG; SkiaSharp decodes it and re-encodes it to private WebP.
    private static readonly byte[] PngBytes = Convert.FromBase64String(
        "iVBORw0KGgoAAAANSUhEUgAAAEAAAAAwCAIAAAAuKetIAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAfklEQVRoge2SAQkAURSDlsQkl8T+QS7GePyBAXQsfJ4mdQMWYH1FdiHvkroBC7C+IruQd0ndgAVYX5FdyLukbsACrK/ILuRdUjdgAdZXZBfyLqkbsADrK7ILeZfUDViA9RXZhbxL6gYswPqK7ELeJXUDFmB9RXYh75K6AY8H/MaAcHmhA58CAAAAAElFTkSuQmCC");

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(SellerSubmissionApiTests));

    [DatabaseFact]
    public async Task Owner_uploads_photos_submits_and_withdraws_with_etag_and_owner_scoping()
    {
        await using var owner = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var other = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var reviewer = await TestAuth.SignInAsync(_factory, Roles.SalesManager);

        var uploads = new[]
        {
            await UploadPhotoAsync(owner, "front.png"),
            await UploadPhotoAsync(owner, "rear.png"),
            await UploadPhotoAsync(owner, "side.png"),
        };
        Assert.All(uploads, upload =>
        {
            Assert.Equal("image/webp", upload.ContentType);
            Assert.True(upload.Width > 0 && upload.Height > 0);
            Assert.True(upload.SizeBytes > 0);
        });

        var created = await CreateSubmissionAsync(owner, uploads);
        Assert.Equal("Submitted", created.Status);
        Assert.Equal(owner.UserId, created.OwnerUserId);
        Assert.Equal(3, created.Photos.Count);
        Assert.Equal(["front", "rear", "side"], created.Photos.Select(photo => photo.Slot).ToArray());
        Assert.Equal([0, 1, 2], created.Photos.Select(photo => photo.SortOrder).ToArray());
        Assert.False(string.IsNullOrWhiteSpace(created.Reference));
        Assert.DoesNotContain(created.Vin!, created.Reference, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(owner.UserId.ToString(), created.Reference, StringComparison.OrdinalIgnoreCase);

        var ownDetail = await owner.Client.GetAsync($"{OwnerBase}/submissions/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, ownDetail.StatusCode);
        Assert.Contains("no-store", ownDetail.Headers.CacheControl?.ToString() ?? string.Empty);
        var etag = ownDetail.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(etag));
        var detail = await ownDetail.Content.ReadFromJsonAsync<SellerSubmissionDto>();
        Assert.Equal("WBA12345678901234", detail!.Vin);
        Assert.Equal(120_000m, detail.AskingPrice);
        Assert.Equal("USD", detail.Currency);

        // Anti-IDOR: another signed-in customer cannot read or withdraw the submission.
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.GetAsync(
            $"{OwnerBase}/submissions/{created.Id}")).StatusCode);
        var foreignWithdraw = await other.PostJsonAsync(
            $"{OwnerBase}/submissions/{created.Id}/withdraw",
            new { },
            ifMatch: etag);
        Assert.Equal(HttpStatusCode.NotFound, foreignWithdraw.StatusCode);

        // Owner list rows are lean: no VIN and no free-text description leak into summaries.
        var myList = await owner.Client.GetAsync($"{OwnerBase}/submissions");
        Assert.Equal(HttpStatusCode.OK, myList.StatusCode);
        using (var listJson = JsonDocument.Parse(await myList.Content.ReadAsStringAsync()))
        {
            var summary = listJson.RootElement.GetProperty("items").EnumerateArray()
                .Single(item => item.GetProperty("id").GetGuid() == created.Id);
            Assert.False(summary.TryGetProperty("vin", out _));
            Assert.False(summary.TryGetProperty("description", out _));
        }

        // Only staff with a global SellerSubmission read permission can open the review queue.
        Assert.Equal(HttpStatusCode.Forbidden,
            (await owner.Client.GetAsync(StaffBase)).StatusCode);
        var queue = await reviewer.Client.GetFromJsonAsync<PagedResult<SellerSubmissionSummaryDto>>(
            $"{StaffBase}?status=Submitted");
        Assert.NotNull(queue);
        Assert.Contains(queue!.Items, item => item.Id == created.Id);

        // Withdraw needs the current ETag: missing -> 428, stale -> 412, matching -> 200.
        var missing = await owner.PostJsonAsync(
            $"{OwnerBase}/submissions/{created.Id}/withdraw", new { });
        Assert.Equal(HttpStatusCode.PreconditionRequired, missing.StatusCode);
        await AssertProblemCodeAsync(missing, "seller_submission.precondition_required");

        var stale = await owner.PostJsonAsync(
            $"{OwnerBase}/submissions/{created.Id}/withdraw",
            new { },
            ifMatch: $"\"seller-submission-{created.Id}-999\"");
        Assert.Equal(HttpStatusCode.PreconditionFailed, stale.StatusCode);
        await AssertProblemCodeAsync(stale, "seller_submission.version_conflict");

        var withdrawn = await owner.PostJsonAsync(
            $"{OwnerBase}/submissions/{created.Id}/withdraw",
            new { },
            ifMatch: etag);
        Assert.Equal(HttpStatusCode.OK, withdrawn.StatusCode);
        Assert.Equal("Withdrawn", (await withdrawn.Content.ReadFromJsonAsync<SellerSubmissionDto>())!.Status);
        Assert.NotEqual(etag, withdrawn.Headers.ETag?.Tag);
    }

    [DatabaseFact]
    public async Task Staff_review_enforces_if_match_and_reason_and_never_creates_a_listing()
    {
        await using var seller = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var reviewer = await TestAuth.SignInAsync(_factory, Roles.SalesManager);
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);

        var approveCandidate = await CreateSubmissionAsync(seller);
        var rejectCandidate = await CreateSubmissionAsync(seller);
        var changeCandidate = await CreateSubmissionAsync(seller);

        var listingsBefore = await CountListingsAsync();
        var catalogVehiclesBefore = await CountCatalogVehiclesAsync();

        // Approve flow: support is read-only (403), reviewer needs If-Match (428/412) and
        // then moves Submitted -> InReview -> Approved with the reviewer email recorded.
        var initialEtag = await GetEtagAsync(support, $"{StaffBase}/{approveCandidate.Id}");
        Assert.Equal(HttpStatusCode.Forbidden, (await support.PostJsonAsync(
            $"{StaffBase}/{approveCandidate.Id}/approve", new { }, ifMatch: initialEtag)).StatusCode);

        var approveWithoutEtag = await reviewer.PostJsonAsync(
            $"{StaffBase}/{approveCandidate.Id}/approve", new { });
        Assert.Equal(HttpStatusCode.PreconditionRequired, approveWithoutEtag.StatusCode);

        var staleApprove = await reviewer.PostJsonAsync(
            $"{StaffBase}/{approveCandidate.Id}/approve",
            new { },
            ifMatch: $"\"seller-submission-{approveCandidate.Id}-999\"");
        Assert.Equal(HttpStatusCode.PreconditionFailed, staleApprove.StatusCode);

        var startReview = await reviewer.PostJsonAsync(
            $"{StaffBase}/{approveCandidate.Id}/start-review",
            new { },
            ifMatch: initialEtag);
        Assert.Equal(HttpStatusCode.OK, startReview.StatusCode);
        var inReview = await startReview.Content.ReadFromJsonAsync<SellerSubmissionDto>();
        Assert.Equal("InReview", inReview!.Status);
        var inReviewEtag = startReview.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(inReviewEtag));

        var approved = await reviewer.PostJsonAsync(
            $"{StaffBase}/{approveCandidate.Id}/approve",
            new { },
            ifMatch: inReviewEtag);
        Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        var approvedDto = await approved.Content.ReadFromJsonAsync<SellerSubmissionDto>();
        Assert.Equal("Approved", approvedDto!.Status);
        Assert.Equal(reviewer.Email, approvedDto.ReviewedBy);
        Assert.NotNull(approvedDto.ReviewedAt);
        Assert.Null(approvedDto.ReviewReason);

        // Reject flow: the trimmed reason is mandatory and capped at 500 characters.
        var rejectEtag = await GetEtagAsync(reviewer, $"{StaffBase}/{rejectCandidate.Id}");
        var rejectBlank = await reviewer.PostJsonAsync(
            $"{StaffBase}/{rejectCandidate.Id}/reject", new { reason = "   " }, ifMatch: rejectEtag);
        Assert.Equal(HttpStatusCode.BadRequest, rejectBlank.StatusCode);
        await AssertProblemCodeAsync(rejectBlank, "seller_submission.reason_required");

        var rejectTooLong = await reviewer.PostJsonAsync(
            $"{StaffBase}/{rejectCandidate.Id}/reject",
            new { reason = new string('x', 501) },
            ifMatch: rejectEtag);
        Assert.Equal(HttpStatusCode.BadRequest, rejectTooLong.StatusCode);
        await AssertProblemCodeAsync(rejectTooLong, "seller_submission.reason_too_long");

        var rejected = await reviewer.PostJsonAsync(
            $"{StaffBase}/{rejectCandidate.Id}/reject",
            new { reason = "  Rear damage is not visible in the photos.  " },
            ifMatch: rejectEtag);
        Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        var rejectedDto = await rejected.Content.ReadFromJsonAsync<SellerSubmissionDto>();
        Assert.Equal("Rejected", rejectedDto!.Status);
        Assert.Equal("Rear damage is not visible in the photos.", rejectedDto.ReviewReason);
        Assert.Equal(reviewer.Email, rejectedDto.ReviewedBy);

        // Change-request flow returns the offer to the seller with a required reason.
        var changeEtag = await GetEtagAsync(reviewer, $"{StaffBase}/{changeCandidate.Id}");
        var changeNoReason = await reviewer.PostJsonAsync(
            $"{StaffBase}/{changeCandidate.Id}/changes-requested", new { reason = "" }, ifMatch: changeEtag);
        Assert.Equal(HttpStatusCode.BadRequest, changeNoReason.StatusCode);

        var changes = await reviewer.PostJsonAsync(
            $"{StaffBase}/{changeCandidate.Id}/changes-requested",
            new { reason = "Please upload an interior photo." },
            ifMatch: changeEtag);
        Assert.Equal(HttpStatusCode.OK, changes.StatusCode);
        var changesDto = await changes.Content.ReadFromJsonAsync<SellerSubmissionDto>();
        Assert.Equal("ChangesRequested", changesDto!.Status);
        Assert.Equal("Please upload an interior photo.", changesDto.ReviewReason);

        // Owner notifications are created atomically for every decision, owner-scoped and no-store.
        var inboxResponse = await seller.Client.GetAsync($"{OwnerBase}/notifications?unreadOnly=false&limit=50");
        Assert.Equal(HttpStatusCode.OK, inboxResponse.StatusCode);
        Assert.Contains("no-store", inboxResponse.Headers.CacheControl?.ToString() ?? string.Empty);
        var inbox = await inboxResponse.Content.ReadFromJsonAsync<List<SellerNotificationDto>>();
        Assert.NotNull(inbox);
        Assert.Equal(3, inbox!.Count);
        var rejectedNotice = inbox.Single(item => item.SubmissionId == rejectCandidate.Id);
        Assert.Equal("Rejected", rejectedNotice.Decision);
        Assert.Equal("Rear damage is not visible in the photos.", rejectedNotice.Reason);
        Assert.Equal("SellerSubmissionReviewed", rejectedNotice.EventType);
        Assert.Equal(rejectCandidate.Reference, rejectedNotice.Reference);
        Assert.False(rejectedNotice.IsRead);
        Assert.Null(rejectedNotice.ReadAt);
        Assert.DoesNotContain("WBA12345678901234", rejectedNotice.Body, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("Approved", inbox.Single(item => item.SubmissionId == approveCandidate.Id).Decision);
        Assert.Equal("ChangesRequested", inbox.Single(item => item.SubmissionId == changeCandidate.Id).Decision);

        var unreadResponse = await seller.Client.GetAsync($"{OwnerBase}/notifications?unreadOnly=true&limit=50");
        Assert.Equal(HttpStatusCode.OK, unreadResponse.StatusCode);
        var unread = await unreadResponse.Content.ReadFromJsonAsync<List<SellerNotificationDto>>();
        Assert.Equal(3, unread!.Count);

        // Anti-IDOR: another authenticated account cannot read or mark the owner's notification read.
        var supportInbox = await support.Client.GetFromJsonAsync<List<SellerNotificationDto>>(
            $"{OwnerBase}/notifications");
        Assert.Empty(supportInbox!);
        var foreignRead = await support.PostJsonAsync(
            $"{OwnerBase}/notifications/{rejectedNotice.Id}/read", new { });
        Assert.Equal(HttpStatusCode.NotFound, foreignRead.StatusCode);

        // Owner marks one read then all remaining read; the server is the source of truth.
        var markOne = await seller.PostJsonAsync(
            $"{OwnerBase}/notifications/{rejectedNotice.Id}/read", new { });
        Assert.Equal(HttpStatusCode.NoContent, markOne.StatusCode);
        var afterOne = await seller.Client.GetFromJsonAsync<List<SellerNotificationDto>>(
            $"{OwnerBase}/notifications");
        Assert.NotNull(afterOne);
        var marked = afterOne!.Single(item => item.Id == rejectedNotice.Id);
        Assert.True(marked.IsRead);
        Assert.NotNull(marked.ReadAt);
        Assert.Equal(2, afterOne.Count(item => !item.IsRead));

        var markAll = await seller.PostJsonAsync($"{OwnerBase}/notifications/read-all", new { });
        Assert.Equal(HttpStatusCode.OK, markAll.StatusCode);
        Assert.Equal(2, await markAll.Content.ReadFromJsonAsync<int>());
        var afterAll = await seller.Client.GetFromJsonAsync<List<SellerNotificationDto>>(
            $"{OwnerBase}/notifications");
        Assert.All(afterAll!, item => Assert.True(item.IsRead));
        var noUnread = await seller.Client.GetFromJsonAsync<List<SellerNotificationDto>>(
            $"{OwnerBase}/notifications?unreadOnly=true");
        Assert.Empty(noUnread!);

        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await anonymous.GetAsync($"{OwnerBase}/notifications")).StatusCode);

        // ADR-006: approving or rejecting a seller offer never creates a listing or catalog car.
        Assert.Equal(listingsBefore, await CountListingsAsync());
        Assert.Equal(catalogVehiclesBefore, await CountCatalogVehiclesAsync());
    }

    [DatabaseFact]
    public async Task Photo_access_is_private_and_uploads_reject_bad_reused_or_foreign_photos()
    {
        await using var owner = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var other = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);

        // Non-image bytes are rejected before anything is stored.
        var badUpload = await owner.PostFileAsync(
            $"{OwnerBase}/photos", "file", "notes.png", "image/png", "not an image"u8.ToArray());
        Assert.Equal(HttpStatusCode.BadRequest, badUpload.StatusCode);
        await AssertProblemCodeAsync(badUpload, "seller_submission.photo.unsupported");

        var front = await UploadPhotoAsync(owner, "front.png");
        var rear = await UploadPhotoAsync(owner, "rear.png");
        var side = await UploadPhotoAsync(owner, "side.png");
        var foreign = await UploadPhotoAsync(other, "foreign.png");

        // Fewer than three photos fails validation; duplicate and foreign uploads fail safely.
        var tooFew = await owner.PostJsonAsync($"{OwnerBase}/submissions", SubmissionBody(front, rear));
        Assert.Equal(HttpStatusCode.BadRequest, tooFew.StatusCode);

        var duplicate = await owner.PostJsonAsync(
            $"{OwnerBase}/submissions", SubmissionBody(front, rear, rear, side));
        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);
        await AssertProblemCodeAsync(duplicate, "seller_submission.photo.duplicate_upload");

        var foreignUse = await owner.PostJsonAsync(
            $"{OwnerBase}/submissions", SubmissionBody(front, rear, side, foreign));
        Assert.Equal(HttpStatusCode.BadRequest, foreignUse.StatusCode);
        await AssertProblemCodeAsync(foreignUse, "seller_submission.photo.upload_not_found");

        // A valid submission claims its staged photos and keeps them owner/staff private.
        var created = await CreateSubmissionAsync(owner, front, rear, side);
        var photoId = created.Photos[0].Id;
        var ownerPhoto = await owner.Client.GetAsync(
            $"{OwnerBase}/submissions/{created.Id}/photos/{photoId}");
        Assert.Equal(HttpStatusCode.OK, ownerPhoto.StatusCode);
        Assert.Equal("image/webp", ownerPhoto.Content.Headers.ContentType?.MediaType);
        Assert.True((await ownerPhoto.Content.ReadAsByteArrayAsync()).Length > 0);

        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(
            $"{OwnerBase}/submissions/{created.Id}/photos/{photoId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.GetAsync(
            $"{OwnerBase}/submissions/{created.Id}/photos/{photoId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await support.Client.GetAsync(
            $"{StaffBase}/{created.Id}/photos/{photoId}")).StatusCode);

        // Claimed uploads cannot be reused by a second submission.
        var reuseUploads = await Task.WhenAll(
            UploadPhotoAsync(owner, "front-2.png"),
            UploadPhotoAsync(owner, "rear-2.png"),
            UploadPhotoAsync(owner, "side-2.png"));
        var reuse = await owner.PostJsonAsync(
            $"{OwnerBase}/submissions", SubmissionBody(reuseUploads[0], reuseUploads[1], front));
        Assert.Equal(HttpStatusCode.BadRequest, reuse.StatusCode);
        await AssertProblemCodeAsync(reuse, "seller_submission.photo.upload_not_found");
    }

    private static async Task<SellerPhotoUploadDto> UploadPhotoAsync(TestAuth auth, string fileName)
    {
        var response = await auth.PostFileAsync(
            $"{OwnerBase}/photos", "file", fileName, "image/png", PngBytes);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var upload = await response.Content.ReadFromJsonAsync<SellerPhotoUploadDto>();
        Assert.NotNull(upload);
        return upload!;
    }

    private static async Task<SellerSubmissionDto> CreateSubmissionAsync(TestAuth auth, params SellerPhotoUploadDto[] uploads)
    {
        if (uploads.Length == 0)
        {
            uploads =
            [
                await UploadPhotoAsync(auth, "front.png"),
                await UploadPhotoAsync(auth, "rear.png"),
                await UploadPhotoAsync(auth, "side.png"),
            ];
        }

        var response = await auth.PostJsonAsync($"{OwnerBase}/submissions", SubmissionBody(uploads));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<SellerSubmissionDto>();
        Assert.NotNull(created);
        return created!;
    }

    private static object SubmissionBody(params SellerPhotoUploadDto[] uploads) => new
    {
        make = "BMW",
        model = "M5",
        trim = "Competition",
        year = 2026,
        mileageKm = 12_000,
        vin = "WBA12345678901234",
        color = "Black",
        bodyType = "Sedan",
        transmission = "automatic",
        fuelType = "Petrol",
        location = "Tehran",
        description = "Owner-supplied description kept private.",
        askingPrice = 120_000m,
        currency = "USD",
        photos = uploads.Select((upload, index) => new
        {
            uploadId = upload.Id,
            slot = index switch
            {
                0 => "front",
                1 => "rear",
                2 => "side",
                _ => "other",
            },
            sortOrder = index,
        }).ToArray(),
    };

    private static async Task<string> GetEtagAsync(TestAuth auth, string path)
    {
        var response = await auth.Client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var etag = response.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(etag));
        return etag!;
    }

    private async Task<int> CountListingsAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        return await db.Listings.CountAsync();
    }

    private async Task<int> CountCatalogVehiclesAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        return await db.Vehicles.CountAsync();
    }

    private static async Task AssertProblemCodeAsync(HttpResponseMessage response, string expectedCode)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(expectedCode, document.RootElement.GetProperty("code").GetString());
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
