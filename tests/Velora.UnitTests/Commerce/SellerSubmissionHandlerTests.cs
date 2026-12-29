using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.SellerSubmissions;
using Velora.Commerce.Domain.SellerSubmissions;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Commerce;

/// <summary>
/// I-20 application handlers: owner scoping/anti-IDOR on every read and write, staged-photo
/// ownership/expiry/claiming, uniform not-found answers for foreign submissions and uploads,
/// and staff review transitions with mandatory reasons.
/// </summary>
public sealed class SellerSubmissionHandlerTests
{
    private static readonly Guid Owner = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid Other = Guid.Parse("22222222-2222-2222-2222-222222222222");

    [Fact]
    public async Task Create_claims_owned_uploads_and_returns_submitted_dto()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uow = new FakeUnitOfWork();
        var uploads = new[]
        {
            SeedUpload(repo, Owner, clock, "front.webp"),
            SeedUpload(repo, Owner, clock, "rear.webp"),
            SeedUpload(repo, Owner, clock, "side.webp"),
        };
        var handler = new CreateSellerSubmissionHandler(repo, uow, clock);
        var command = Command(uploads);

        var result = await handler.HandleAsync(command);

        Assert.True(result.IsSuccess);
        Assert.Equal("Submitted", result.Value.Status);
        Assert.Equal(3, result.Value.Photos.Count);
        Assert.All(uploads, upload => Assert.True(upload.IsClaimed));
        Assert.All(uploads, upload => Assert.Equal(result.Value.Id, upload.SubmissionId));
        Assert.Single(repo.Submissions);
        Assert.Equal(1, uow.SaveCount);
    }

    [Fact]
    public async Task Create_rejects_foreign_upload_with_the_same_answer_as_missing()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uow = new FakeUnitOfWork();
        var own = new[]
        {
            SeedUpload(repo, Owner, clock, "front.webp"),
            SeedUpload(repo, Owner, clock, "rear.webp"),
        };
        var foreign = SeedUpload(repo, Other, clock, "foreign.webp");
        var handler = new CreateSellerSubmissionHandler(repo, uow, clock);

        var result = await handler.HandleAsync(Command([own[0], own[1], foreign]));

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.photo.upload_not_found", result.Error.Code);
        Assert.False(foreign.IsClaimed);
        Assert.All(own, upload => Assert.False(upload.IsClaimed));
        Assert.Empty(repo.Submissions);
        Assert.Equal(0, uow.SaveCount);
    }

    [Fact]
    public async Task Create_rejects_claimed_expired_and_unknown_uploads()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uow = new FakeUnitOfWork();
        var claimed = SeedUpload(repo, Owner, clock, "claimed.webp");
        claimed.Claim(Guid.NewGuid(), clock.UtcNow);
        var expired = SeedUpload(repo, Owner, new FakeClock(clock.UtcNow.AddDays(-2)), "expired.webp");
        var fresh = new[]
        {
            SeedUpload(repo, Owner, clock, "front.webp"),
            SeedUpload(repo, Owner, clock, "rear.webp"),
        };
        var handler = new CreateSellerSubmissionHandler(repo, uow, clock);

        var claimedResult = await handler.HandleAsync(Command([fresh[0], fresh[1], claimed]));
        var expiredResult = await handler.HandleAsync(Command([fresh[0], fresh[1], expired]));
        var unknownResult = await handler.HandleAsync(Command(
        [
            new SellerSubmissionPhotoCommand(fresh[0].Id, "front", 0),
            new SellerSubmissionPhotoCommand(fresh[1].Id, "rear", 1),
            new SellerSubmissionPhotoCommand(Guid.NewGuid(), "side", 2),
        ]));

        Assert.Equal("seller_submission.photo.upload_not_found", claimedResult.Error.Code);
        Assert.Equal("seller_submission.photo.upload_not_found", expiredResult.Error.Code);
        Assert.Equal("seller_submission.photo.upload_not_found", unknownResult.Error.Code);
        Assert.Empty(repo.Submissions);
    }

    [Fact]
    public async Task Create_rejects_duplicate_upload_ids_and_negative_order()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uow = new FakeUnitOfWork();
        var uploads = new[]
        {
            SeedUpload(repo, Owner, clock, "front.webp"),
            SeedUpload(repo, Owner, clock, "rear.webp"),
            SeedUpload(repo, Owner, clock, "side.webp"),
        };
        var handler = new CreateSellerSubmissionHandler(repo, uow, clock);

        var duplicate = await handler.HandleAsync(Command(
        [
            new SellerSubmissionPhotoCommand(uploads[0].Id, "front", 0),
            new SellerSubmissionPhotoCommand(uploads[0].Id, "rear", 1),
            new SellerSubmissionPhotoCommand(uploads[1].Id, "side", 2),
        ]));
        var negative = await handler.HandleAsync(Command(
        [
            new SellerSubmissionPhotoCommand(uploads[0].Id, "front", -1),
            new SellerSubmissionPhotoCommand(uploads[1].Id, "rear", 1),
            new SellerSubmissionPhotoCommand(uploads[2].Id, "side", 2),
        ]));

        Assert.Equal("seller_submission.photo.duplicate_upload", duplicate.Error.Code);
        Assert.Equal("seller_submission.photo.sort_order_invalid", negative.Error.Code);
        Assert.Empty(repo.Submissions);
    }

    [Fact]
    public async Task Create_rejects_empty_owner_and_too_few_photos()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var handler = new CreateSellerSubmissionHandler(repo, new FakeUnitOfWork(), clock);

        var noOwner = await handler.HandleAsync(Command(Array.Empty<SellerSubmissionPhotoCommand>(), Guid.Empty));
        var tooFew = await handler.HandleAsync(Command(
        [
            new SellerSubmissionPhotoCommand(Guid.NewGuid(), "front", 0),
        ]));

        Assert.Equal("seller_submission.owner_required", noOwner.Error.Code);
        Assert.Equal("seller_submission.photos.minimum", tooFew.Error.Code);
    }

    [Fact]
    public async Task Create_requires_front_slot_and_valid_vehicle_fields()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uploads = new[]
        {
            SeedUpload(repo, Owner, clock, "a.webp"),
            SeedUpload(repo, Owner, clock, "b.webp"),
            SeedUpload(repo, Owner, clock, "c.webp"),
        };
        var handler = new CreateSellerSubmissionHandler(repo, new FakeUnitOfWork(), clock);
        var noFront = await handler.HandleAsync(Command(
        [
            new SellerSubmissionPhotoCommand(uploads[0].Id, "rear", 0),
            new SellerSubmissionPhotoCommand(uploads[1].Id, "side", 1),
            new SellerSubmissionPhotoCommand(uploads[2].Id, "interior", 2),
        ]));
        var badVin = await handler.HandleAsync(Command(uploads) with { Vin = "BAD" });

        Assert.Equal("seller_submission.photos.front_required", noFront.Error.Code);
        Assert.Equal("seller_submission.vin_invalid", badVin.Error.Code);
        Assert.Empty(repo.Submissions);
    }

    [Fact]
    public async Task Upload_processes_saves_and_stages_an_owned_photo()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uow = new FakeUnitOfWork();
        var store = new FakeSellerPhotoStore();
        var processor = new FakeSellerPhotoProcessor(_ => new SellerPhotoProcessingResult([1, 2, 3], 1200, 800));
        var handler = new UploadSellerPhotoHandler(repo, processor, store, uow, clock);

        var result = await handler.HandleAsync(new UploadSellerPhotoCommand(Owner, [9, 9, 9], "  C:\\fakepath\\front photo.jpg  "));

        Assert.True(result.IsSuccess);
        Assert.Equal("front photo.jpg", result.Value.OriginalName);
        Assert.Equal("image/webp", result.Value.ContentType);
        Assert.Equal(3, result.Value.SizeBytes);
        Assert.Equal(1200, result.Value.Width);
        Assert.Single(repo.Uploads);
        Assert.Equal(Owner, repo.Uploads[0].OwnerUserId);
        Assert.Equal([1, 2, 3], store.Files.Values.Single());
        Assert.Equal(1, uow.SaveCount);
    }

    [Fact]
    public async Task Upload_rejects_empty_oversized_and_unsupported_bytes()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var store = new FakeSellerPhotoStore();
        var processor = new FakeSellerPhotoProcessor(_ => null);
        var handler = new UploadSellerPhotoHandler(repo, processor, store, new FakeUnitOfWork(), clock);

        var empty = await handler.HandleAsync(new UploadSellerPhotoCommand(Owner, [], "empty.jpg"));
        var oversized = await handler.HandleAsync(new UploadSellerPhotoCommand(
            Owner,
            new byte[SellerPhotoLimits.MaxUploadBytes + 1],
            "big.jpg"));
        var unsupported = await handler.HandleAsync(new UploadSellerPhotoCommand(Owner, [1, 2, 3], "x.txt"));
        var noOwner = await handler.HandleAsync(new UploadSellerPhotoCommand(Guid.Empty, [1, 2, 3], "x.jpg"));

        Assert.Equal("seller_submission.photo.empty", empty.Error.Code);
        Assert.Equal("seller_submission.photo.too_large", oversized.Error.Code);
        Assert.Equal("seller_submission.photo.unsupported", unsupported.Error.Code);
        Assert.Equal("seller_submission.owner_required", noOwner.Error.Code);
        Assert.Empty(repo.Uploads);
        Assert.Empty(store.Files);
    }

    [Fact]
    public async Task Upload_enforces_the_unclaimed_photo_cap_per_owner()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        for (var index = 0; index < SellerPhotoLimits.MaxUnclaimedPerOwner; index++)
        {
            SeedUpload(repo, Owner, clock, $"photo-{index}.webp");
        }

        var store = new FakeSellerPhotoStore();
        var processor = new FakeSellerPhotoProcessor(_ => new SellerPhotoProcessingResult([1], 10, 10));
        var handler = new UploadSellerPhotoHandler(repo, processor, store, new FakeUnitOfWork(), clock);

        var result = await handler.HandleAsync(new UploadSellerPhotoCommand(Owner, [1, 2, 3], "extra.jpg"));

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.photo.limit", result.Error.Code);
        Assert.Empty(store.Files);
    }

    [Fact]
    public async Task Upload_deletes_the_stored_blob_when_the_staged_row_is_invalid()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var store = new FakeSellerPhotoStore();
        var processor = new FakeSellerPhotoProcessor(_ => new SellerPhotoProcessingResult([1, 2, 3], 0, 10));
        var handler = new UploadSellerPhotoHandler(repo, processor, store, new FakeUnitOfWork(), clock);

        var result = await handler.HandleAsync(new UploadSellerPhotoCommand(Owner, [1, 2, 3], "x.jpg"));

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.photo.metadata_invalid", result.Error.Code);
        Assert.Empty(store.Files);
        Assert.Empty(repo.Uploads);
    }

    [Fact]
    public async Task Upload_sanitizes_empty_file_names()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var store = new FakeSellerPhotoStore();
        var processor = new FakeSellerPhotoProcessor(_ => new SellerPhotoProcessingResult([1], 10, 10));
        var handler = new UploadSellerPhotoHandler(repo, processor, store, new FakeUnitOfWork(), clock);

        var result = await handler.HandleAsync(new UploadSellerPhotoCommand(Owner, [1, 2, 3], "   "));

        Assert.True(result.IsSuccess);
        Assert.Equal("photo.webp", result.Value.OriginalName);
    }

    [Fact]
    public async Task Get_is_owner_scoped_with_uniform_not_found_for_foreign_callers()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var submission = CreateSubmission(repo, clock, Owner);
        var handler = new GetSellerSubmissionHandler(repo);

        var owner = await handler.HandleAsync(new GetSellerSubmissionQuery(submission.Id, Owner, IsStaff: false));
        var staff = await handler.HandleAsync(new GetSellerSubmissionQuery(submission.Id, Other, IsStaff: true));
        var foreign = await handler.HandleAsync(new GetSellerSubmissionQuery(submission.Id, Other, IsStaff: false));
        var anonymous = await handler.HandleAsync(new GetSellerSubmissionQuery(submission.Id, null, IsStaff: false));
        var missing = await handler.HandleAsync(new GetSellerSubmissionQuery(Guid.NewGuid(), Owner, IsStaff: false));

        Assert.True(owner.IsSuccess);
        Assert.True(staff.IsSuccess);
        Assert.Equal("seller_submission.not_found", foreign.Error.Code);
        Assert.Equal("seller_submission.not_found", anonymous.Error.Code);
        Assert.Equal("seller_submission.not_found", missing.Error.Code);
    }

    [Fact]
    public async Task Photo_query_is_owner_or_staff_only()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var submission = CreateSubmission(repo, clock, Owner);
        var photo = submission.Photos.OrderBy(item => item.SortOrder).First();
        var handler = new GetSellerSubmissionPhotoHandler(repo);

        var owner = await handler.HandleAsync(new GetSellerSubmissionPhotoQuery(submission.Id, photo.Id, Owner, IsStaff: false));
        var staff = await handler.HandleAsync(new GetSellerSubmissionPhotoQuery(submission.Id, photo.Id, Other, IsStaff: true));
        var foreign = await handler.HandleAsync(new GetSellerSubmissionPhotoQuery(submission.Id, photo.Id, Other, IsStaff: false));
        var missingPhoto = await handler.HandleAsync(new GetSellerSubmissionPhotoQuery(submission.Id, Guid.NewGuid(), Owner, IsStaff: false));

        Assert.True(owner.IsSuccess);
        Assert.Equal(photo.File, owner.Value.File);
        Assert.True(staff.IsSuccess);
        Assert.Equal("seller_submission.not_found", foreign.Error.Code);
        Assert.Equal("seller_submission.not_found", missingPhoto.Error.Code);
    }

    [Fact]
    public async Task Owner_list_only_returns_the_callers_submissions()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        CreateSubmission(repo, clock, Owner);
        CreateSubmission(repo, clock, Other);
        var handler = new ListSellerSubmissionsHandler(repo);

        var result = await handler.HandleAsync(new ListMySellerSubmissionsQuery(Owner, 1, 20));

        Assert.True(result.IsSuccess);
        var item = Assert.Single(result.Value.Items);
        Assert.Equal(Owner, item.OwnerUserId);
        Assert.Equal(1, result.Value.TotalCount);
    }

    [Fact]
    public async Task Staff_list_filters_by_status_and_clamps_paging()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var submitted = CreateSubmission(repo, clock, Owner);
        var approved = CreateSubmission(repo, clock, Other);
        approved.Approve("reviewer", clock);
        var handler = new ListSellerSubmissionsHandler(repo);

        var filtered = await handler.HandleAsync(new ListStaffSellerSubmissionsQuery(SellerSubmissionStatus.Approved, 0, 500));
        var all = await handler.HandleAsync(new ListStaffSellerSubmissionsQuery(null, 1, 20));

        Assert.True(filtered.IsSuccess);
        Assert.Equal(1, filtered.Value.Page);
        Assert.Equal(50, filtered.Value.PageSize);
        Assert.Equal(approved.Id, Assert.Single(filtered.Value.Items).Id);
        Assert.Equal(2, all.Value.TotalCount);
        Assert.Contains(all.Value.Items, item => item.Id == submitted.Id);
    }

    [Fact]
    public async Task Withdraw_handler_hides_foreign_submissions()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var submission = CreateSubmission(repo, clock, Owner);
        var uow = new FakeUnitOfWork();
        var handler = new WithdrawSellerSubmissionHandler(repo, uow, clock);

        var foreign = await handler.HandleAsync(new WithdrawSellerSubmissionCommand(submission.Id, Other));
        var missing = await handler.HandleAsync(new WithdrawSellerSubmissionCommand(Guid.NewGuid(), Owner));

        Assert.Equal("seller_submission.not_found", foreign.Error.Code);
        Assert.Equal("seller_submission.not_found", missing.Error.Code);
        Assert.Equal(SellerSubmissionStatus.Submitted, submission.Status);
        Assert.Equal(0, uow.SaveCount);

        var owner = await handler.HandleAsync(new WithdrawSellerSubmissionCommand(submission.Id, Owner));

        Assert.True(owner.IsSuccess);
        Assert.Equal("Withdrawn", owner.Value.Status);
        Assert.Equal(1, uow.SaveCount);
    }

    [Fact]
    public async Task Withdraw_handler_rejects_non_withdrawable_states_and_empty_owner()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var submission = CreateSubmission(repo, clock, Owner);
        submission.Approve("reviewer", clock);
        var handler = new WithdrawSellerSubmissionHandler(repo, new FakeUnitOfWork(), clock);

        var approved = await handler.HandleAsync(new WithdrawSellerSubmissionCommand(submission.Id, Owner));
        var noOwner = await handler.HandleAsync(new WithdrawSellerSubmissionCommand(submission.Id, Guid.Empty));

        Assert.Equal("seller_submission.not_withdrawable", approved.Error.Code);
        Assert.Equal("seller_submission.owner_required", noOwner.Error.Code);
    }

    [Fact]
    public async Task Staff_review_handlers_transition_and_require_reasons()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var uow = new FakeUnitOfWork();
        var submission = CreateSubmission(repo, clock, Owner);
        var notifications = new InMemorySellerNotificationRepository();
        var start = new StartSellerSubmissionReviewHandler(repo, uow, clock);
        var approve = new ApproveSellerSubmissionHandler(repo, notifications, uow, clock);
        var reject = new RejectSellerSubmissionHandler(repo, notifications, uow, clock);
        var requestChanges = new RequestSellerSubmissionChangesHandler(repo, notifications, uow, clock);

        var started = await start.HandleAsync(new StartSellerSubmissionReviewCommand(submission.Id));
        Assert.True(started.IsSuccess);
        Assert.Equal("InReview", started.Value.Status);

        var noReason = await reject.HandleAsync(new RejectSellerSubmissionCommand(submission.Id, "reviewer@example.com", "  "));
        Assert.Equal("seller_submission.reason_required", noReason.Error.Code);

        var changed = await requestChanges.HandleAsync(
            new RequestSellerSubmissionChangesCommand(submission.Id, "reviewer@example.com", "  Add interior photos.  "));
        Assert.True(changed.IsSuccess);
        Assert.Equal("ChangesRequested", changed.Value.Status);
        Assert.Equal("Add interior photos.", changed.Value.ReviewReason);
        var decisionNotice = Assert.Single(notifications.Items);
        Assert.Equal(Owner, decisionNotice.OwnerUserId);
        Assert.Equal(submission.Id, decisionNotice.SubmissionId);
        Assert.Equal("ChangesRequested", decisionNotice.Decision);
        Assert.Equal("Add interior photos.", decisionNotice.Reason);

        // A change request is not awaiting a staff decision: the next decision conflicts and
        // must not add a second notification.
        var approvedAfterChanges = await approve.HandleAsync(
            new ApproveSellerSubmissionCommand(submission.Id, "reviewer@example.com"));
        Assert.Equal("seller_submission.not_reviewable", approvedAfterChanges.Error.Code);
        Assert.Single(notifications.Items);

        var missing = await approve.HandleAsync(new ApproveSellerSubmissionCommand(Guid.NewGuid(), "reviewer"));
        Assert.Equal("seller_submission.not_found", missing.Error.Code);
        Assert.Single(notifications.Items);
    }

    [Fact]
    public async Task Staff_reject_approve_flow_records_reviewer_and_reason()
    {
        var clock = new FakeClock();
        var repo = new InMemorySellerSubmissionRepository();
        var submission = CreateSubmission(repo, clock, Owner);
        var notifications = new InMemorySellerNotificationRepository();
        var reject = new RejectSellerSubmissionHandler(repo, notifications, new FakeUnitOfWork(), clock);

        var rejected = await reject.HandleAsync(
            new RejectSellerSubmissionCommand(submission.Id, "  reviewer@example.com ", "Photos are blurry."));

        Assert.True(rejected.IsSuccess);
        Assert.Equal("Rejected", rejected.Value.Status);
        Assert.Equal("reviewer@example.com", rejected.Value.ReviewedBy);
        Assert.Equal("Photos are blurry.", rejected.Value.ReviewReason);
        var notice = Assert.Single(notifications.Items);
        Assert.Equal("Rejected", notice.Decision);
        Assert.Equal("Photos are blurry.", notice.Reason);
        Assert.Equal(submission.Reference, notice.Reference);
        Assert.DoesNotContain("WBA12345678901234", notice.Body, StringComparison.OrdinalIgnoreCase);
    }

    private static CreateSellerSubmissionCommand Command(
        IReadOnlyList<SellerSubmissionPhotoUpload> uploads,
        Guid? owner = null) =>
        Command(uploads
            .Select((upload, index) => new SellerSubmissionPhotoCommand(
                upload.Id,
                index == 0 ? "front" : index == 1 ? "rear" : "side",
                index))
            .ToList(), owner);

    private static CreateSellerSubmissionCommand Command(
        IReadOnlyList<SellerSubmissionPhotoCommand> photos,
        Guid? owner = null) => new(
        owner ?? Owner,
        "BMW",
        "M5",
        "Competition",
        2024,
        12_000,
        "WBA12345678901234",
        "Black",
        "Sedan",
        "Automatic",
        "Petrol",
        "Dubai",
        "One owner.",
        82_000m,
        "USD",
        photos);

    private static SellerSubmissionPhotoUpload SeedUpload(
        InMemorySellerSubmissionRepository repo,
        Guid owner,
        FakeClock clock,
        string name)
    {
        var upload = SellerSubmissionPhotoUpload.Create(
            owner,
            $"{Guid.NewGuid():N}.webp",
            name,
            "image/webp",
            2048,
            1200,
            800,
            clock.UtcNow);
        repo.AddUpload(upload);
        return upload;
    }

    private static SellerSubmission CreateSubmission(
        InMemorySellerSubmissionRepository repo,
        FakeClock clock,
        Guid owner)
    {
        var uploads = new[]
        {
            SeedUpload(repo, owner, clock, "front.webp"),
            SeedUpload(repo, owner, clock, "rear.webp"),
            SeedUpload(repo, owner, clock, "side.webp"),
        };
        var input = new SellerSubmissionInput(
            "BMW",
            "M5",
            "Competition",
            2024,
            12_000,
            "WBA12345678901234",
            "Black",
            "Sedan",
            "Automatic",
            "Petrol",
            "Dubai",
            "One owner.",
            82_000m,
            "USD");
        var photos = uploads
            .Select((upload, index) => new SellerSubmissionPhotoInput(
                upload.File,
                upload.OriginalName,
                upload.ContentType,
                upload.SizeBytes,
                upload.Width,
                upload.Height,
                index == 0 ? "front" : index == 1 ? "rear" : "side",
                index))
            .ToList();
        var submission = SellerSubmission.Create(owner, input, photos, clock).Value;
        repo.Add(submission);
        return submission;
    }

    private sealed class FakeUnitOfWork : ICommerceUnitOfWork
    {
        public int SaveCount { get; private set; }

        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            SaveCount++;
            return Task.FromResult(1);
        }
    }

    private sealed class FakeSellerPhotoProcessor(Func<byte[], SellerPhotoProcessingResult?> process)
        : ISellerPhotoProcessor
    {
        public SellerPhotoProcessingResult? Process(byte[] bytes) => process(bytes);
    }

    private sealed class FakeSellerPhotoStore : ISellerPhotoStore
    {
        public Dictionary<string, byte[]> Files { get; } = new(StringComparer.Ordinal);

        public Task<string> SaveAsync(byte[] webpBytes, CancellationToken cancellationToken = default)
        {
            var file = $"{Guid.NewGuid():N}.webp";
            Files[file] = webpBytes;
            return Task.FromResult(file);
        }

        public Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default) =>
            Task.FromResult(Files.TryGetValue(file, out var bytes) ? bytes : null);

        public Task DeleteAsync(string file, CancellationToken cancellationToken = default)
        {
            Files.Remove(file);
            return Task.CompletedTask;
        }
    }

    private sealed class InMemorySellerNotificationRepository : ISellerNotificationRepository
    {
        public List<SellerNotification> Items { get; } = [];

        public void Add(SellerNotification notification) => Items.Add(notification);

        public Task<IReadOnlyList<SellerNotification>> ListForOwnerAsync(
            Guid ownerUserId,
            bool unreadOnly,
            int limit,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SellerNotification>>(
                Items.Where(item => item.OwnerUserId == ownerUserId && (!unreadOnly || !item.IsRead))
                    .OrderByDescending(item => item.CreatedAt)
                    .Take(Math.Max(1, limit))
                    .ToList());

        public Task<bool> MarkReadAsync(
            Guid ownerUserId,
            Guid notificationId,
            DateTimeOffset now,
            CancellationToken cancellationToken = default)
        {
            var item = Items.FirstOrDefault(notification =>
                notification.Id == notificationId && notification.OwnerUserId == ownerUserId);
            if (item is null)
            {
                return Task.FromResult(false);
            }

            item.MarkRead(now);
            return Task.FromResult(true);
        }

        public Task<int> MarkAllReadAsync(
            Guid ownerUserId,
            DateTimeOffset now,
            CancellationToken cancellationToken = default)
        {
            var unread = Items.Where(item => item.OwnerUserId == ownerUserId && !item.IsRead).ToList();
            foreach (var item in unread)
            {
                item.MarkRead(now);
            }

            return Task.FromResult(unread.Count);
        }
    }

    private sealed class InMemorySellerSubmissionRepository : ISellerSubmissionRepository
    {
        public List<SellerSubmission> Submissions { get; } = [];

        public List<SellerSubmissionPhotoUpload> Uploads { get; } = [];

        public Task<SellerSubmission?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
            Task.FromResult(Submissions.FirstOrDefault(submission => submission.Id == id));

        public Task<(IReadOnlyList<SellerSubmission> Items, long Total)> ListForOwnerAsync(
            Guid ownerUserId,
            int page,
            int pageSize,
            CancellationToken cancellationToken = default)
        {
            var filtered = Submissions
                .Where(submission => submission.OwnerUserId == ownerUserId)
                .OrderByDescending(submission => submission.CreatedAt)
                .ToList();
            return Task.FromResult<(IReadOnlyList<SellerSubmission>, long)>(
                (filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList(), filtered.Count));
        }

        public Task<(IReadOnlyList<SellerSubmission> Items, long Total)> ListForStaffAsync(
            SellerSubmissionStatus? status,
            int page,
            int pageSize,
            CancellationToken cancellationToken = default)
        {
            var filtered = Submissions
                .Where(submission => status is null || submission.Status == status)
                .OrderByDescending(submission => submission.SubmittedAt)
                .ToList();
            return Task.FromResult<(IReadOnlyList<SellerSubmission>, long)>(
                (filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList(), filtered.Count));
        }

        public Task<IReadOnlyList<SellerSubmissionPhotoUpload>> GetUploadsAsync(
            IReadOnlyCollection<Guid> ids,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SellerSubmissionPhotoUpload>>(
                Uploads.Where(upload => ids.Contains(upload.Id)).ToList());

        public Task<int> CountUnclaimedUploadsAsync(Guid ownerUserId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Uploads.Count(upload => upload.OwnerUserId == ownerUserId && !upload.IsClaimed));

        public Task<IReadOnlyList<SellerSubmissionPhotoUpload>> ListExpiredUnclaimedUploadsAsync(
            DateTimeOffset createdBefore,
            int take,
            CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<SellerSubmissionPhotoUpload>>(
                Uploads.Where(upload => !upload.IsClaimed && upload.CreatedAt < createdBefore)
                    .OrderBy(upload => upload.CreatedAt)
                    .Take(take)
                    .ToList());

        public void Add(SellerSubmission submission) => Submissions.Add(submission);

        public void AddUpload(SellerSubmissionPhotoUpload upload) => Uploads.Add(upload);

        public void RemoveUpload(SellerSubmissionPhotoUpload upload) => Uploads.Remove(upload);
    }
}
