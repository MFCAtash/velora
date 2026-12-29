using System.Text.RegularExpressions;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.SellerSubmissions.Events;

namespace Velora.Commerce.Domain.SellerSubmissions;

/// <summary>
/// Seller-submitted vehicle offer (I-20), deliberately a separate aggregate/table from
/// <see cref="Listings.Listing"/>. Per ADR-006 a Commerce listing never stores VIN or inventory
/// data; the seller's explicitly supplied VIN and photos live here as private, owner-scoped data.
///
/// Staff approval only records the review outcome. It never creates, links or publishes a public
/// <see cref="Listings.Listing"/>: that still requires a Catalog vehicle link and the publication
/// gates enforced by Catalog and Commerce listings.
/// </summary>
public sealed class SellerSubmission : AggregateRoot<Guid>, IAuditable
{
    public const int MinimumPhotos = 3;
    public const int MaxPhotos = 12;
    public const int MaxReasonLength = 500;
    public const int MinimumYear = 1900;
    public const int MaxMileageKm = 2_000_000;
    public const int MaxDescriptionLength = 2000;
    public const decimal MaxAskingPrice = 100_000_000m;
    public const string DefaultCurrency = "USD";
    public const int VinLength = 17;

    private readonly List<SellerSubmissionPhoto> _photos = [];

    private SellerSubmission()
    {
    }

    private SellerSubmission(
        Guid id,
        string reference,
        Guid ownerUserId,
        DateTimeOffset now)
        : base(id)
    {
        Reference = reference;
        OwnerUserId = ownerUserId;
        Status = SellerSubmissionStatus.Submitted;
        SubmittedAt = now;
        CreatedAt = now;
        UpdatedAt = now;
        Revision = 1;
    }

    /// <summary>Stable, human-readable reference (never the owner id or VIN).</summary>
    public string Reference { get; private set; } = string.Empty;

    public Guid OwnerUserId { get; private set; }

    public SellerSubmissionStatus Status { get; private set; }

    public string Make { get; private set; } = string.Empty;

    public string Model { get; private set; } = string.Empty;

    public string? Trim { get; private set; }

    public int Year { get; private set; }

    public int? MileageKm { get; private set; }

    /// <summary>Explicitly supplied VIN; masked in the append-only audit log.</summary>
    [AuditMasked]
    public string? Vin { get; private set; }

    public string? Color { get; private set; }

    public string? BodyType { get; private set; }

    public string? Transmission { get; private set; }

    public string? FuelType { get; private set; }

    public string? Location { get; private set; }

    /// <summary>Seller-authored free text; masked in the append-only audit log.</summary>
    [AuditMasked]
    public string? Description { get; private set; }

    public decimal? AskingPrice { get; private set; }

    public string Currency { get; private set; } = DefaultCurrency;

    public IReadOnlyCollection<SellerSubmissionPhoto> Photos => _photos.AsReadOnly();

    public DateTimeOffset SubmittedAt { get; private set; }

    public DateTimeOffset? ReviewedAt { get; private set; }

    public string? ReviewedBy { get; private set; }

    /// <summary>Staff reason for a rejection or a change request (trimmed, max 500 chars).</summary>
    [AuditMasked]
    public string? ReviewReason { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    /// <summary>Optimistic concurrency version used for strong ETags and If-Match checks.</summary>
    public int Revision { get; private set; }

    public static Result<SellerSubmission> Create(
        Guid ownerUserId,
        SellerSubmissionInput input,
        IReadOnlyList<SellerSubmissionPhotoInput> photos,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(input);
        ArgumentNullException.ThrowIfNull(photos);

        if (ownerUserId == Guid.Empty)
        {
            return Result.Failure<SellerSubmission>(
                Error.Validation("seller_submission.owner_required", "A seller submission requires an owner."));
        }

        var now = clock.UtcNow;
        var fields = ValidateFields(input, now, out var fieldFailure);
        if (fields is null)
        {
            return Result.Failure<SellerSubmission>(fieldFailure!);
        }

        var photoFailure = ValidatePhotos(photos);
        if (photoFailure is not null)
        {
            return Result.Failure<SellerSubmission>(photoFailure);
        }

        var id = Guid.CreateVersion7();
        var submission = new SellerSubmission(id, $"sel_{id:N}", ownerUserId, now);
        submission.ApplyFields(fields);
        submission.ApplyPhotos(photos);
        submission.RaiseDomainEvent(new SellerSubmissionSubmitted(submission.Id, ownerUserId, now));
        return Result.Success(submission);
    }

    /// <summary>Moves a new submission into review. Idempotent only in the sense of rejecting repeat calls.</summary>
    public Result StartReview(IClock clock)
    {
        if (Status != SellerSubmissionStatus.Submitted)
        {
            return Result.Failure(Error.Conflict(
                "seller_submission.not_reviewable",
                "Only a newly submitted seller submission can be moved into review."));
        }

        Status = SellerSubmissionStatus.InReview;
        Touch(clock);
        return Result.Success();
    }

    private void Touch(IClock clock)
    {
        UpdatedAt = clock.UtcNow;
        Revision++;
    }

    /// <summary>
    /// Approves the seller submission. This is a review outcome only: it does not create or
    /// publish a Listing (ADR-006), which remains gated by Catalog vehicle linkage and the
    /// separate publication/activation checks.
    /// </summary>
    public Result Approve(string? reviewer, IClock clock)
    {
        var reviewerFailure = ValidateReviewable(reviewer, out var normalizedReviewer);
        if (reviewerFailure is not null)
        {
            return Result.Failure(reviewerFailure);
        }

        var now = clock.UtcNow;
        Status = SellerSubmissionStatus.Approved;
        ReviewedBy = normalizedReviewer;
        ReviewedAt = now;
        ReviewReason = null;
        Touch(clock);
        RaiseDomainEvent(new SellerSubmissionReviewed(
            Id, OwnerUserId, nameof(SellerSubmissionStatus.Approved), normalizedReviewer!, null, now));
        return Result.Success();
    }

    /// <summary>Rejects the submission; a trimmed reason (max 500 chars) is mandatory.</summary>
    public Result Reject(string? reviewer, string? reason, IClock clock)
    {
        var reviewerFailure = ValidateReviewable(reviewer, out var normalizedReviewer);
        if (reviewerFailure is not null)
        {
            return Result.Failure(reviewerFailure);
        }

        var reasonFailure = ValidateReason(reason, out var normalizedReason);
        if (reasonFailure is not null)
        {
            return Result.Failure(reasonFailure);
        }

        var now = clock.UtcNow;
        Status = SellerSubmissionStatus.Rejected;
        ReviewedBy = normalizedReviewer;
        ReviewedAt = now;
        ReviewReason = normalizedReason;
        Touch(clock);
        RaiseDomainEvent(new SellerSubmissionReviewed(
            Id, OwnerUserId, nameof(SellerSubmissionStatus.Rejected), normalizedReviewer!, normalizedReason, now));
        return Result.Success();
    }

    /// <summary>Returns the submission to the seller with a required trimmed reason (max 500 chars).</summary>
    public Result RequestChanges(string? reviewer, string? reason, IClock clock)
    {
        var reviewerFailure = ValidateReviewable(reviewer, out var normalizedReviewer);
        if (reviewerFailure is not null)
        {
            return Result.Failure(reviewerFailure);
        }

        var reasonFailure = ValidateReason(reason, out var normalizedReason);
        if (reasonFailure is not null)
        {
            return Result.Failure(reasonFailure);
        }

        var now = clock.UtcNow;
        Status = SellerSubmissionStatus.ChangesRequested;
        ReviewedBy = normalizedReviewer;
        ReviewedAt = now;
        ReviewReason = normalizedReason;
        Touch(clock);
        RaiseDomainEvent(new SellerSubmissionReviewed(
            Id, OwnerUserId, nameof(SellerSubmissionStatus.ChangesRequested), normalizedReviewer!, normalizedReason, now));
        return Result.Success();
    }

    /// <summary>Withdraws a submission that has not yet received a final decision.</summary>
    public Result Withdraw(Guid actorUserId, IClock clock)
    {
        if (actorUserId == Guid.Empty || actorUserId != OwnerUserId)
        {
            return Result.Failure(Error.Forbidden(
                "seller_submission.not_owner",
                "Only the seller who created the submission can withdraw it."));
        }

        if (Status is not (SellerSubmissionStatus.Submitted
            or SellerSubmissionStatus.InReview
            or SellerSubmissionStatus.ChangesRequested))
        {
            return Result.Failure(Error.Conflict(
                "seller_submission.not_withdrawable",
                "This submission can no longer be withdrawn."));
        }

        Status = SellerSubmissionStatus.Withdrawn;
        var now = clock.UtcNow;
        UpdatedAt = now;
        Revision++;
        RaiseDomainEvent(new SellerSubmissionWithdrawn(Id, OwnerUserId, now));
        return Result.Success();
    }

    private Error? ValidateReviewable(string? reviewer, out string? normalizedReviewer)
    {
        normalizedReviewer = string.IsNullOrWhiteSpace(reviewer) ? null : reviewer.Trim();
        if (normalizedReviewer is null)
        {
            return Error.Validation(
                "seller_submission.reviewer_required",
                "A reviewer is required.");
        }

        if (Status is not (SellerSubmissionStatus.Submitted or SellerSubmissionStatus.InReview))
        {
            return Error.Conflict(
                "seller_submission.not_reviewable",
                "This submission is not awaiting a staff decision.");
        }

        return null;
    }

    private static Error? ValidateReason(string? reason, out string? normalizedReason)
    {
        normalizedReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        if (normalizedReason is null)
        {
            return Error.Validation(
                "seller_submission.reason_required",
                "A rejection or change request requires a reason.");
        }

        if (normalizedReason.Length > MaxReasonLength)
        {
            return Error.Validation(
                "seller_submission.reason_too_long",
                $"The reason must be at most {MaxReasonLength} characters.");
        }

        return null;
    }

    private static Error? ValidatePhotos(IReadOnlyList<SellerSubmissionPhotoInput> photos)
    {
        if (photos.Count < MinimumPhotos)
        {
            return Error.Validation(
                "seller_submission.photos.minimum",
                $"At least {MinimumPhotos} photos are required.");
        }

        if (photos.Count > MaxPhotos)
        {
            return Error.Validation(
                "seller_submission.photos.maximum",
                $"At most {MaxPhotos} photos are allowed.");
        }

        var slots = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var photo in photos)
        {
            if (photo is null)
            {
                return Error.Validation("seller_submission.photo.required", "Photo metadata is required.");
            }

            if (string.IsNullOrWhiteSpace(photo.File))
            {
                return Error.Validation("seller_submission.photo.file_required", "A photo requires a stored file.");
            }

            if (string.IsNullOrWhiteSpace(photo.OriginalName))
            {
                return Error.Validation(
                    "seller_submission.photo.name_required",
                    "A photo requires an original file name.");
            }

            if (!SellerSubmissionPhotoSlots.IsValid(photo.Slot))
            {
                return Error.Validation(
                    "seller_submission.photo.slot_invalid",
                    "The photo checklist slot is not recognised.");
            }

            if (photo.SizeBytes <= 0 || photo.Width <= 0 || photo.Height <= 0)
            {
                return Error.Validation(
                    "seller_submission.photo.metadata_invalid",
                    "The photo metadata is incomplete.");
            }

            slots.Add(SellerSubmissionPhotoSlots.Normalize(photo.Slot));
        }

        if (!slots.Contains("front"))
        {
            return Error.Validation(
                "seller_submission.photos.front_required",
                "A front photo is required so staff can identify the vehicle.");
        }

        return null;
    }

    private static NormalizedFields? ValidateFields(
        SellerSubmissionInput input,
        DateTimeOffset now,
        out Error? failure)
    {
        failure = null;

        if (string.IsNullOrWhiteSpace(input.Make))
        {
            failure = Error.Validation("seller_submission.make_required", "The vehicle make is required.");
            return null;
        }

        if (string.IsNullOrWhiteSpace(input.Model))
        {
            failure = Error.Validation("seller_submission.model_required", "The vehicle model is required.");
            return null;
        }

        var make = input.Make.Trim();
        var model = input.Model.Trim();
        var trim = Clean(input.Trim);
        if (make.Length > 80 || model.Length > 80 || trim is { Length: > 80 })
        {
            failure = Error.Validation("seller_submission.name_too_long", "Make, model and trim must be at most 80 characters.");
            return null;
        }

        var maxYear = now.Year + 1;
        if (input.Year is null || input.Year < MinimumYear || input.Year > maxYear)
        {
            failure = Error.Validation(
                "seller_submission.year_invalid",
                $"The model year must be between {MinimumYear} and {maxYear}.");
            return null;
        }

        if (input.MileageKm is < 0 or > MaxMileageKm)
        {
            failure = Error.Validation(
                "seller_submission.mileage_invalid",
                $"Mileage must be between 0 and {MaxMileageKm} km.");
            return null;
        }

        string? vin = null;
        if (!string.IsNullOrWhiteSpace(input.Vin))
        {
            vin = Regex.Replace(input.Vin.Trim(), @"[\s-]+", string.Empty).ToUpperInvariant();
            if (vin.Length != VinLength
                || !Regex.IsMatch(vin, "^[A-Z0-9]+$")
                || vin.Contains('I') || vin.Contains('O') || vin.Contains('Q'))
            {
                failure = Error.Validation(
                    "seller_submission.vin_invalid",
                    "A VIN must be 17 letters/digits and cannot contain I, O or Q.");
                return null;
            }
        }

        var color = Clean(input.Color);
        var bodyType = Clean(input.BodyType);
        var transmission = Clean(input.Transmission);
        var fuelType = Clean(input.FuelType);
        var location = Clean(input.Location);
        var description = Clean(input.Description);
        if (color is { Length: > 40 }
            || bodyType is { Length: > 30 }
            || transmission is { Length: > 30 }
            || fuelType is { Length: > 30 }
            || location is { Length: > 120 }
            || description is { Length: > MaxDescriptionLength })
        {
            failure = Error.Validation(
                "seller_submission.details_too_long",
                "One of the vehicle detail fields exceeds its maximum length.");
            return null;
        }

        if (input.AskingPrice is < 0 or > MaxAskingPrice)
        {
            failure = Error.Validation(
                "seller_submission.asking_price_invalid",
                $"The asking price must be between 0 and {MaxAskingPrice}.");
            return null;
        }

        var currency = string.IsNullOrWhiteSpace(input.Currency)
            ? DefaultCurrency
            : input.Currency.Trim().ToUpperInvariant();
        if (currency.Length != 3 || !Regex.IsMatch(currency, "^[A-Z]{3}$"))
        {
            failure = Error.Validation("seller_submission.currency_invalid", "Currency must be a 3-letter ISO code.");
            return null;
        }

        return new NormalizedFields(
            make,
            model,
            trim,
            input.Year.Value,
            input.MileageKm,
            vin,
            color,
            bodyType,
            transmission,
            fuelType,
            location,
            description,
            input.AskingPrice,
            currency);
    }

    private static string? Clean(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private void ApplyFields(NormalizedFields fields)
    {
        Make = fields.Make;
        Model = fields.Model;
        Trim = fields.Trim;
        Year = fields.Year;
        MileageKm = fields.MileageKm;
        Vin = fields.Vin;
        Color = fields.Color;
        BodyType = fields.BodyType;
        Transmission = fields.Transmission;
        FuelType = fields.FuelType;
        Location = fields.Location;
        Description = fields.Description;
        AskingPrice = fields.AskingPrice;
        Currency = fields.Currency;
    }

    private void ApplyPhotos(IReadOnlyList<SellerSubmissionPhotoInput> photos)
    {
        _photos.Clear();
        var ordered = photos
            .OrderBy(photo => photo.SortOrder)
            .ThenBy(photo => photo.Slot, StringComparer.Ordinal)
            .ToList();
        for (var index = 0; index < ordered.Count; index++)
        {
            var photo = ordered[index];
            _photos.Add(SellerSubmissionPhoto.Create(
                Id,
                photo.File!,
                photo.OriginalName!,
                string.IsNullOrWhiteSpace(photo.ContentType) ? "image/webp" : photo.ContentType,
                photo.SizeBytes,
                photo.Width,
                photo.Height,
                photo.Slot!,
                index));
        }
    }

    private sealed record NormalizedFields(
        string Make,
        string Model,
        string? Trim,
        int Year,
        int? MileageKm,
        string? Vin,
        string? Color,
        string? BodyType,
        string? Transmission,
        string? FuelType,
        string? Location,
        string? Description,
        decimal? AskingPrice,
        string Currency);
}

/// <summary>Seller-supplied vehicle facts for a submission.</summary>
public sealed record SellerSubmissionInput(
    string? Make,
    string? Model,
    string? Trim,
    int? Year,
    int? MileageKm,
    string? Vin,
    string? Color,
    string? BodyType,
    string? Transmission,
    string? FuelType,
    string? Location,
    string? Description,
    decimal? AskingPrice,
    string? Currency);

/// <summary>Validated private photo descriptor attached to a submission.</summary>
public sealed record SellerSubmissionPhotoInput(
    string? File,
    string? OriginalName,
    string? ContentType,
    long SizeBytes,
    int Width,
    int Height,
    string? Slot,
    int SortOrder);
