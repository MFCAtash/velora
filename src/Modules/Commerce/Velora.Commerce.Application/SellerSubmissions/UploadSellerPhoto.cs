using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

/// <summary>
/// Uploads and processes one seller photo into private storage, returning an opaque staged id
/// that <see cref="CreateSellerSubmissionHandler"/> can reference. Uploads are not idempotency-key
/// bound: a failed-response retry may stage an extra photo, which expires unclaimed after 24h and
/// is bounded per owner. Binary metadata (EXIF/GPS) is stripped by the processor.
/// </summary>
public sealed record UploadSellerPhotoCommand(Guid OwnerUserId, byte[]? Bytes, string? FileName)
    : ICommand<Result<SellerPhotoUploadDto>>;

public sealed class UploadSellerPhotoHandler(
    ISellerSubmissionRepository repository,
    ISellerPhotoProcessor processor,
    ISellerPhotoStore store,
    ICommerceUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<UploadSellerPhotoCommand, Result<SellerPhotoUploadDto>>
{
    public async Task<Result<SellerPhotoUploadDto>> HandleAsync(
        UploadSellerPhotoCommand command,
        CancellationToken cancellationToken = default)
    {
        if (command.OwnerUserId == Guid.Empty)
        {
            return Result.Failure<SellerPhotoUploadDto>(Error.Validation(
                "seller_submission.owner_required",
                "A seller photo upload requires an authenticated owner."));
        }

        if (command.Bytes is not { Length: > 0 })
        {
            return Result.Failure<SellerPhotoUploadDto>(Error.Validation(
                "seller_submission.photo.empty",
                "The uploaded file is empty."));
        }

        if (command.Bytes.Length > SellerPhotoLimits.MaxUploadBytes)
        {
            return Result.Failure<SellerPhotoUploadDto>(Error.Validation(
                "seller_submission.photo.too_large",
                "The photo must be 10 MB or smaller."));
        }

        var stagedCount = await repository.CountUnclaimedUploadsAsync(command.OwnerUserId, cancellationToken);
        if (stagedCount >= SellerPhotoLimits.MaxUnclaimedPerOwner)
        {
            return Result.Failure<SellerPhotoUploadDto>(Error.Conflict(
                "seller_submission.photo.limit",
                "Too many pending photo uploads. Submit or wait for older uploads to expire."));
        }

        SellerPhotoProcessingResult? processed;
        try
        {
            processed = processor.Process(command.Bytes);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            processed = null;
        }

        if (processed is null)
        {
            return Result.Failure<SellerPhotoUploadDto>(Error.Validation(
                "seller_submission.photo.unsupported",
                "Only valid JPEG, PNG or WebP images are accepted."));
        }

        var file = await store.SaveAsync(processed.WebpBytes, cancellationToken);
        try
        {
            var now = clock.UtcNow;
            var upload = SellerSubmissionPhotoUpload.Create(
                command.OwnerUserId,
                file,
                SanitizeFileName(command.FileName),
                "image/webp",
                processed.WebpBytes.LongLength,
                processed.Width,
                processed.Height,
                now);

            repository.AddUpload(upload);
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return Result.Success(new SellerPhotoUploadDto(
                upload.Id,
                upload.OriginalName,
                upload.ContentType,
                upload.SizeBytes,
                upload.Width,
                upload.Height,
                upload.CreatedAt));
        }
        catch (DomainException exception)
        {
            await SafeDeleteAsync(file);
            return Result.Failure<SellerPhotoUploadDto>(Error.Validation(exception.Code, exception.Message));
        }
        catch
        {
            await SafeDeleteAsync(file);
            throw;
        }
    }

    private static string SanitizeFileName(string? fileName)
    {
        var raw = fileName ?? string.Empty;
        // Handle both separators explicitly so a browser-supplied Windows path is stripped on any OS.
        var separatorIndex = raw.LastIndexOfAny(['/', '\\']);
        var name = separatorIndex >= 0 ? raw[(separatorIndex + 1)..] : raw;
        var cleaned = new string(name.Where(ch => !char.IsControl(ch)).ToArray()).Trim();
        if (cleaned.Length == 0)
        {
            cleaned = "photo.webp";
        }

        return cleaned.Length > 200 ? cleaned[..200] : cleaned;
    }

    private async Task SafeDeleteAsync(string file)
    {
        try
        {
            await store.DeleteAsync(file, CancellationToken.None);
        }
        catch
        {
            // Best-effort cleanup; the stale staged blob is unreachable without a database row.
        }
    }
}
