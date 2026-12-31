using FluentValidation;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

/// <summary>Reference to a previously uploaded, owner-scoped private photo.</summary>
public sealed record SellerSubmissionPhotoCommand(Guid UploadId, string? Slot, int SortOrder);

public sealed record CreateSellerSubmissionCommand(
    Guid OwnerUserId,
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
    string? Currency,
    IReadOnlyList<SellerSubmissionPhotoCommand>? Photos) : ICommand<Result<SellerSubmissionDto>>;

/// <summary>
/// Creates a seller submission in <c>Submitted</c> state and sends it to the staff review queue.
/// Photos must be staged through <see cref="UploadSellerPhotoHandler"/> first: each upload must
/// belong to the caller, be unclaimed and not expired. The submission is a separate aggregate
/// from <see cref="Listing"/> (ADR-006) and never creates or publishes a public listing.
/// </summary>
public sealed class CreateSellerSubmissionHandler(
    ISellerSubmissionRepository repository,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<CreateSellerSubmissionCommand, Result<SellerSubmissionDto>>
{
    public async Task<Result<SellerSubmissionDto>> HandleAsync(
        CreateSellerSubmissionCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.OwnerUserId == Guid.Empty)
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.owner_required",
                "A seller submission requires an authenticated owner."));
        }

        var requestedPhotos = command.Photos ?? [];
        if (requestedPhotos.Count < SellerSubmission.MinimumPhotos)
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.photos.minimum",
                $"At least {SellerSubmission.MinimumPhotos} photos are required."));
        }

        if (requestedPhotos.Count > SellerSubmission.MaxPhotos)
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.photos.maximum",
                $"At most {SellerSubmission.MaxPhotos} photos are allowed."));
        }

        var distinctIds = requestedPhotos.Select(photo => photo.UploadId).Distinct().ToList();
        if (distinctIds.Count != requestedPhotos.Count)
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.photo.duplicate_upload",
                "A staged photo can only be used once per submission."));
        }

        if (requestedPhotos.Any(photo => photo.SortOrder < 0))
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.photo.sort_order_invalid",
                "Photo order cannot be negative."));
        }

        var uploads = await repository.GetUploadsAsync(distinctIds, cancellationToken);
        var byId = uploads.ToDictionary(upload => upload.Id);
        var now = clock.UtcNow;
        var expiryCutoff = now - SellerPhotoLimits.UnclaimedLifetime;

        foreach (var photo in requestedPhotos)
        {
            if (!byId.TryGetValue(photo.UploadId, out var upload)
                || upload.OwnerUserId != command.OwnerUserId
                || upload.IsClaimed
                || upload.CreatedAt < expiryCutoff)
            {
                // One uniform answer for missing, foreign, already-used and expired uploads so a
                // caller cannot probe whether another owner's photo id exists (anti-IDOR).
                return Result.Failure<SellerSubmissionDto>(Error.Validation(
                    "seller_submission.photo.upload_not_found",
                    "One or more selected photos are missing or expired. Please upload them again."));
            }
        }

        var input = new SellerSubmissionInput(
            command.Make,
            command.Model,
            command.Trim,
            command.Year,
            command.MileageKm,
            command.Vin,
            command.Color,
            command.BodyType,
            command.Transmission,
            command.FuelType,
            command.Location,
            command.Description,
            command.AskingPrice,
            command.Currency);

        var photoInputs = requestedPhotos
            .Select(photo =>
            {
                var upload = byId[photo.UploadId];
                return new SellerSubmissionPhotoInput(
                    upload.File,
                    upload.OriginalName,
                    upload.ContentType,
                    upload.SizeBytes,
                    upload.Width,
                    upload.Height,
                    photo.Slot,
                    photo.SortOrder);
            })
            .ToList();

        Result<SellerSubmission> created;
        try
        {
            created = SellerSubmission.Create(command.OwnerUserId, input, photoInputs, clock);
        }
        catch (DomainException exception)
        {
            return Result.Failure<SellerSubmissionDto>(Error.Validation(exception.Code, exception.Message));
        }

        if (created.IsFailure)
        {
            return Result.Failure<SellerSubmissionDto>(created.Error);
        }

        var submission = created.Value;
        foreach (var photo in requestedPhotos)
        {
            byId[photo.UploadId].Claim(submission.Id, now);
        }

        repository.Add(submission);
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (Exception exception) when (exception.GetType().Name == "DbUpdateConcurrencyException")
        {
            // Lost the compare-and-set on a staged photo (xmin): the other submission claimed it.
            return Result.Failure<SellerSubmissionDto>(Error.Validation(
                "seller_submission.photo.upload_not_found",
                "One or more selected photos are missing or expired. Please upload them again."));
        }

        return Result.Success(SellerSubmissionDto.FromDomain(submission));
    }
}

public sealed class CreateSellerSubmissionValidator : AbstractValidator<CreateSellerSubmissionCommand>
{
    public CreateSellerSubmissionValidator()
    {
        // OwnerUserId is assigned from the authenticated session by the endpoint, never trusted
        // from the body; the handler still rejects an empty owner defensively.

        RuleFor(x => x.Make).NotEmpty().MaximumLength(80);
        RuleFor(x => x.Model).NotEmpty().MaximumLength(80);
        RuleFor(x => x.Trim).MaximumLength(80);
        RuleFor(x => x.Year)
            .NotNull()
            .Must(year => year is null || (year >= SellerSubmission.MinimumYear && year <= 2100))
            .WithMessage($"The model year must be between {SellerSubmission.MinimumYear} and 2100.");

        RuleFor(x => x.MileageKm)
            .Must(mileage => mileage is null || (mileage >= 0 && mileage <= SellerSubmission.MaxMileageKm))
            .WithMessage($"Mileage must be between 0 and {SellerSubmission.MaxMileageKm} km.");

        RuleFor(x => x.Vin).MaximumLength(32);
        RuleFor(x => x.Color).MaximumLength(40);
        RuleFor(x => x.BodyType).MaximumLength(30);
        RuleFor(x => x.Transmission).MaximumLength(30);
        RuleFor(x => x.FuelType).MaximumLength(30);
        RuleFor(x => x.Location).MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(SellerSubmission.MaxDescriptionLength);
        RuleFor(x => x.AskingPrice)
            .Must(price => price is null || (price >= 0 && price <= SellerSubmission.MaxAskingPrice))
            .WithMessage($"The asking price must be between 0 and {SellerSubmission.MaxAskingPrice}.");

        RuleFor(x => x.Currency)
            .Length(3)
            .Matches("^[A-Za-z]{3}$")
            .When(x => !string.IsNullOrWhiteSpace(x.Currency));

        RuleFor(x => x.Photos)
            .NotNull()
            .Must(photos => photos is { Count: >= SellerSubmission.MinimumPhotos and <= SellerSubmission.MaxPhotos })
            .WithMessage(
                $"A submission requires between {SellerSubmission.MinimumPhotos} and {SellerSubmission.MaxPhotos} photos.");

        RuleForEach(x => x.Photos).ChildRules(photo =>
        {
            photo.RuleFor(x => x.UploadId).NotEmpty();
            photo.RuleFor(x => x.Slot)
                .Must(SellerSubmissionPhotoSlots.IsValid)
                .WithMessage("The photo checklist slot is not recognised.");
            photo.RuleFor(x => x.SortOrder).GreaterThanOrEqualTo(0);
        });
    }
}
