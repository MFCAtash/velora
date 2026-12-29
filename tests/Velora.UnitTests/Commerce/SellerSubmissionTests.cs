using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.SellerSubmissions;
using Velora.Commerce.Domain.SellerSubmissions.Events;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Commerce;

/// <summary>
/// I-20 seller submission aggregate: validation, the review state machine, mandatory trimmed
/// rejection/change reasons and the owner-only withdraw rule. The aggregate is deliberately
/// separate from Listing (ADR-006): approval never creates or publishes a public listing.
/// </summary>
public sealed class SellerSubmissionTests
{
    private static readonly Guid Owner = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid Other = Guid.Parse("22222222-2222-2222-2222-222222222222");

    [Fact]
    public void Create_starts_submitted_with_reference_revision_and_event()
    {
        var clock = new FakeClock();

        var result = SellerSubmission.Create(Owner, Input(), Photos(), clock);

        Assert.True(result.IsSuccess);
        var submission = result.Value;
        Assert.Equal(SellerSubmissionStatus.Submitted, submission.Status);
        Assert.StartsWith("sel_", submission.Reference, StringComparison.Ordinal);
        Assert.DoesNotContain(Owner.ToString(), submission.Reference, StringComparison.Ordinal);
        Assert.Equal(1, submission.Revision);
        Assert.Equal(clock.UtcNow, submission.SubmittedAt);
        Assert.Equal(3, submission.Photos.Count);
        Assert.Equal([0, 1, 2], submission.Photos.OrderBy(photo => photo.SortOrder).Select(photo => photo.SortOrder));
        var domainEvent = Assert.Single(submission.DomainEvents);
        var submitted = Assert.IsType<SellerSubmissionSubmitted>(domainEvent);
        Assert.Equal(submission.Id, submitted.SubmissionId);
        Assert.Equal(Owner, submitted.OwnerUserId);
    }

    [Fact]
    public void Create_orders_photos_by_sort_order_and_normalizes_fields()
    {
        var clock = new FakeClock();
        var photos = new[]
        {
            Photo("side", 2, "side.webp"),
            Photo("front", 0, "front.webp"),
            Photo("rear", 1, "rear.webp"),
        };

        var submission = SellerSubmission.Create(
            Owner,
            Input() with { Make = "  BMW ", Model = " M5 ", Vin = " wba-12345678901234 ", Currency = "usd" },
            photos,
            clock).Value;

        Assert.Equal("BMW", submission.Make);
        Assert.Equal("M5", submission.Model);
        Assert.Equal("WBA12345678901234", submission.Vin);
        Assert.Equal("USD", submission.Currency);
        Assert.Equal(["front", "rear", "side"], submission.Photos.OrderBy(p => p.SortOrder).Select(p => p.Slot));
    }

    [Fact]
    public void Create_rejects_empty_owner()
    {
        var result = SellerSubmission.Create(Guid.Empty, Input(), Photos(), new FakeClock());

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.owner_required", result.Error.Code);
    }

    [Theory]
    [InlineData(null, "model", "seller_submission.make_required")]
    [InlineData("BMW", null, "seller_submission.model_required")]
    public void Create_requires_make_and_model(string? make, string? model, string expectedCode)
    {
        var result = SellerSubmission.Create(
            Owner,
            Input() with { Make = make, Model = model },
            Photos(),
            new FakeClock());

        Assert.True(result.IsFailure);
        Assert.Equal(expectedCode, result.Error.Code);
    }

    [Theory]
    [InlineData(1899)]
    [InlineData(3000)]
    public void Create_rejects_year_outside_allowed_range(int year)
    {
        var result = SellerSubmission.Create(Owner, Input() with { Year = year }, Photos(), new FakeClock());

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.year_invalid", result.Error.Code);
    }

    [Fact]
    public void Create_rejects_negative_mileage_and_price()
    {
        var clock = new FakeClock();
        var mileage = SellerSubmission.Create(Owner, Input() with { MileageKm = -1 }, Photos(), clock);
        var price = SellerSubmission.Create(Owner, Input() with { AskingPrice = -1m }, Photos(), clock);

        Assert.Equal("seller_submission.mileage_invalid", mileage.Error.Code);
        Assert.Equal("seller_submission.asking_price_invalid", price.Error.Code);
    }

    [Theory]
    [InlineData("SHORT")]
    [InlineData("WBA1234567890123O")] // O is not allowed in a VIN
    [InlineData("WBA1234567890123I")]
    [InlineData("WBA1234567890123Q")]
    [InlineData("WBA1234567890123!")]
    public void Create_rejects_invalid_vin(string vin)
    {
        var result = SellerSubmission.Create(Owner, Input() with { Vin = vin }, Photos(), new FakeClock());

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.vin_invalid", result.Error.Code);
    }

    [Fact]
    public void Create_allows_omitting_vin()
    {
        var result = SellerSubmission.Create(Owner, Input() with { Vin = null }, Photos(), new FakeClock());

        Assert.True(result.IsSuccess);
        Assert.Null(result.Value.Vin);
    }

    [Fact]
    public void Create_rejects_invalid_currency_and_overlong_description()
    {
        var clock = new FakeClock();
        var currency = SellerSubmission.Create(Owner, Input() with { Currency = "US" }, Photos(), clock);
        var description = SellerSubmission.Create(
            Owner,
            Input() with { Description = new string('x', SellerSubmission.MaxDescriptionLength + 1) },
            Photos(),
            clock);

        Assert.Equal("seller_submission.currency_invalid", currency.Error.Code);
        Assert.Equal("seller_submission.details_too_long", description.Error.Code);
    }

    [Fact]
    public void Create_requires_between_three_and_twelve_photos()
    {
        var clock = new FakeClock();
        var tooFew = SellerSubmission.Create(Owner, Input(), [Photo("front", 0), Photo("rear", 1)], clock);
        var tooMany = SellerSubmission.Create(
            Owner,
            Input(),
            Enumerable.Range(0, SellerSubmission.MaxPhotos + 1)
                .Select(index => Photo(index == 0 ? "front" : "other", index))
                .ToList(),
            clock);

        Assert.Equal("seller_submission.photos.minimum", tooFew.Error.Code);
        Assert.Equal("seller_submission.photos.maximum", tooMany.Error.Code);
    }

    [Fact]
    public void Create_requires_a_front_photo()
    {
        var photos = new[] { Photo("rear", 0), Photo("side", 1), Photo("interior", 2) };

        var result = SellerSubmission.Create(Owner, Input(), photos, new FakeClock());

        Assert.True(result.IsFailure);
        Assert.Equal("seller_submission.photos.front_required", result.Error.Code);
    }

    [Fact]
    public void Create_rejects_unknown_slot_and_incomplete_metadata()
    {
        var clock = new FakeClock();
        var slot = SellerSubmission.Create(
            Owner,
            Input(),
            [Photo("front", 0), Photo("roof", 1), Photo("side", 2)],
            clock);
        var metadata = SellerSubmission.Create(
            Owner,
            Input(),
            [Photo("front", 0), Photo("rear", 1) with { Width = 0 }, Photo("side", 2)],
            clock);

        Assert.Equal("seller_submission.photo.slot_invalid", slot.Error.Code);
        Assert.Equal("seller_submission.photo.metadata_invalid", metadata.Error.Code);
    }

    [Fact]
    public void StartReview_moves_submitted_to_in_review_once()
    {
        var clock = new FakeClock();
        var submission = Create(clock);

        var first = submission.StartReview(clock);
        var second = submission.StartReview(clock);

        Assert.True(first.IsSuccess);
        Assert.Equal(SellerSubmissionStatus.InReview, submission.Status);
        Assert.Equal(2, submission.Revision);
        Assert.True(second.IsFailure);
        Assert.Equal("seller_submission.not_reviewable", second.Error.Code);
    }

    [Fact]
    public void Approve_records_reviewer_without_requiring_a_reason()
    {
        var clock = new FakeClock();
        var submission = Create(clock);
        submission.StartReview(clock);

        var result = submission.Approve("  reviewer@example.com  ", clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(SellerSubmissionStatus.Approved, submission.Status);
        Assert.Equal("reviewer@example.com", submission.ReviewedBy);
        Assert.Equal(clock.UtcNow, submission.ReviewedAt);
        Assert.Null(submission.ReviewReason);
        Assert.Equal(3, submission.Revision);
        var reviewed = Assert.Single(submission.DomainEvents.OfType<SellerSubmissionReviewed>());
        Assert.Equal(nameof(SellerSubmissionStatus.Approved), reviewed.Decision);
        Assert.Null(reviewed.Reason);
    }

    [Fact]
    public void Approve_requires_a_reviewer_and_a_reviewable_status()
    {
        var clock = new FakeClock();
        var submission = Create(clock);

        var noReviewer = submission.Approve("   ", clock);
        Assert.Equal("seller_submission.reviewer_required", noReviewer.Error.Code);

        submission.Withdraw(Owner, clock);
        var afterWithdraw = submission.Approve("reviewer", clock);
        Assert.Equal("seller_submission.not_reviewable", afterWithdraw.Error.Code);
    }

    [Fact]
    public void Reject_requires_a_trimmed_reason_within_500_characters()
    {
        var clock = new FakeClock();
        var submission = Create(clock);

        Assert.Equal("seller_submission.reason_required", submission.Reject("reviewer", null, clock).Error.Code);
        Assert.Equal("seller_submission.reason_required", submission.Reject("reviewer", "   ", clock).Error.Code);
        Assert.Equal(
            "seller_submission.reason_too_long",
            submission.Reject("reviewer", new string('x', SellerSubmission.MaxReasonLength + 1), clock).Error.Code);
        Assert.Equal(SellerSubmissionStatus.Submitted, submission.Status);
        Assert.Equal(1, submission.Revision);

        var result = submission.Reject("reviewer", "  Photos are too blurry.  ", clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(SellerSubmissionStatus.Rejected, submission.Status);
        Assert.Equal("Photos are too blurry.", submission.ReviewReason);
        Assert.Equal(2, submission.Revision);
        var reviewed = Assert.Single(submission.DomainEvents.OfType<SellerSubmissionReviewed>());
        Assert.Equal(nameof(SellerSubmissionStatus.Rejected), reviewed.Decision);
        Assert.Equal("Photos are too blurry.", reviewed.Reason);
    }

    [Fact]
    public void RequestChanges_sets_changes_requested_with_reason_and_can_be_withdrawn()
    {
        var clock = new FakeClock();
        var submission = Create(clock);

        var result = submission.RequestChanges("reviewer", "  Add interior photos. ", clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(SellerSubmissionStatus.ChangesRequested, submission.Status);
        Assert.Equal("Add interior photos.", submission.ReviewReason);
        Assert.True(submission.Withdraw(Owner, clock).IsSuccess);
        Assert.Equal(SellerSubmissionStatus.Withdrawn, submission.Status);
    }

    [Fact]
    public void Reject_and_request_changes_accept_the_maximum_reason_length()
    {
        var clock = new FakeClock();
        var reason = new string('r', SellerSubmission.MaxReasonLength);

        var rejected = Create(clock);
        var changed = Create(clock);

        Assert.True(rejected.Reject("reviewer", reason, clock).IsSuccess);
        Assert.Equal(reason, rejected.ReviewReason);
        Assert.True(changed.RequestChanges("reviewer", reason, clock).IsSuccess);
        Assert.Equal(reason, changed.ReviewReason);
    }

    [Fact]
    public void Withdraw_is_owner_only()
    {
        var clock = new FakeClock();
        var submission = Create(clock);

        var foreign = submission.Withdraw(Other, clock);
        var anonymous = submission.Withdraw(Guid.Empty, clock);

        Assert.True(foreign.IsFailure);
        Assert.Equal("seller_submission.not_owner", foreign.Error.Code);
        Assert.Equal("seller_submission.not_owner", anonymous.Error.Code);
        Assert.Equal(SellerSubmissionStatus.Submitted, submission.Status);
    }

    [Fact]
    public void Withdraw_is_rejected_after_a_final_decision()
    {
        var clock = new FakeClock();
        var approved = Create(clock);
        approved.Approve("reviewer", clock);
        var rejected = Create(clock);
        rejected.Reject("reviewer", "reason", clock);
        var withdrawn = Create(clock);
        withdrawn.Withdraw(Owner, clock);

        Assert.Equal("seller_submission.not_withdrawable", approved.Withdraw(Owner, clock).Error.Code);
        Assert.Equal("seller_submission.not_withdrawable", rejected.Withdraw(Owner, clock).Error.Code);
        Assert.Equal("seller_submission.not_withdrawable", withdrawn.Withdraw(Owner, clock).Error.Code);
    }

    [Fact]
    public void Withdraw_raises_event_and_increments_revision()
    {
        var clock = new FakeClock();
        var submission = Create(clock);
        clock.Advance(TimeSpan.FromMinutes(5));

        var result = submission.Withdraw(Owner, clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(2, submission.Revision);
        Assert.Equal(clock.UtcNow, submission.UpdatedAt);
        var withdrawn = Assert.Single(submission.DomainEvents.OfType<SellerSubmissionWithdrawn>());
        Assert.Equal(Owner, withdrawn.OwnerUserId);
    }

    [Fact]
    public void Photo_slots_validate_and_normalize()
    {
        Assert.True(SellerSubmissionPhotoSlots.IsValid(" FRONT "));
        Assert.False(SellerSubmissionPhotoSlots.IsValid("roof"));
        Assert.False(SellerSubmissionPhotoSlots.IsValid(null));
        Assert.Equal("interior", SellerSubmissionPhotoSlots.Normalize(" Interior "));
        Assert.Equal("other", SellerSubmissionPhotoSlots.Normalize(null));
    }

    private static SellerSubmission Create(FakeClock clock) =>
        SellerSubmission.Create(Owner, Input(), Photos(), clock).Value;

    private static SellerSubmissionInput Input() => new(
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
        "One owner, full service history.",
        82_000m,
        "USD");

    private static IReadOnlyList<SellerSubmissionPhotoInput> Photos() =>
    [
        Photo("front", 0, "front.webp"),
        Photo("rear", 1, "rear.webp"),
        Photo("side", 2, "side.webp"),
    ];

    private static SellerSubmissionPhotoInput Photo(string slot, int order, string fileName = "photo.webp") =>
        new(
            $"file-{order}.webp",
            fileName,
            "image/webp",
            2048,
            1200,
            800,
            slot,
            order);
}
