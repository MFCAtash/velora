using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Vehicles;

public sealed record PresignedVehicleMediaUploadDto(
    string StoredName,
    string File,
    string UploadUrl,
    string Method,
    string ContentType,
    IReadOnlyDictionary<string, string> Headers,
    DateTimeOffset ExpiresAt);

public sealed record PresignVehicleMediaUploadCommand(
    string VehicleId,
    string ContentType,
    long SizeBytes) : ICommand<Result<PresignedVehicleMediaUploadDto>>;

/// <summary>
/// Issues a short-lived direct-to-quarantine PUT URL when the active store supports presigning
/// (S3). The file is still invisible until the complete endpoint validates magic bytes/size and
/// the existing scan/process pipeline succeeds. Local dev gets an explicit 409 instead of a fake URL.
/// </summary>
public sealed class PresignVehicleMediaUploadHandler(
    IVehicleRepository vehicles,
    IMediaFileStore fileStore)
    : ICommandHandler<PresignVehicleMediaUploadCommand, Result<PresignedVehicleMediaUploadDto>>
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

    public async Task<Result<PresignedVehicleMediaUploadDto>> HandleAsync(
        PresignVehicleMediaUploadCommand command,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetByIdAsync(command.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<PresignedVehicleMediaUploadDto>(
                Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        if (command.SizeBytes <= 0 || command.SizeBytes > UploadVehicleMediaHandler.MaxUploadBytes)
        {
            return Result.Failure<PresignedVehicleMediaUploadDto>(Error.Validation(
                "media.file.too_large",
                $"Uploaded file must be between 1 and {UploadVehicleMediaHandler.MaxUploadBytes} bytes."));
        }

        var extension = command.ContentType?.Trim().ToLowerInvariant() switch
        {
            "image/jpeg" => ".jpg",
            "image/png" => ".png",
            "image/webp" => ".webp",
            _ => null,
        };
        if (extension is null)
        {
            return Result.Failure<PresignedVehicleMediaUploadDto>(Error.Validation(
                "media.file.unsupported_type",
                "Only image/jpeg, image/png and image/webp uploads are accepted."));
        }

        if (fileStore is not IMediaPresignedUploadStore presigned)
        {
            return Result.Failure<PresignedVehicleMediaUploadDto>(Error.Conflict(
                "media.presign.unavailable",
                "The active media store does not support direct uploads; use the multipart upload endpoint."));
        }

        var upload = await presigned.CreateQuarantineUploadUrlAsync(
            extension,
            command.ContentType!,
            Lifetime,
            cancellationToken);
        return Result.Success(new PresignedVehicleMediaUploadDto(
            upload.StoredName,
            upload.File,
            upload.UploadUrl,
            upload.Method,
            upload.ContentType,
            upload.Headers,
            upload.ExpiresAt));
    }
}

public sealed record CompleteVehicleMediaUploadCommand(
    string VehicleId,
    string StoredName,
    string? FileName,
    string? Alt,
    string? Angle,
    string? Credit,
    string? License,
    string? SourceUrl,
    string? LicenseExpiresAt) : ICommand<Result<VehicleMediaUploadDto>>;

/// <summary>
/// Completes a direct-to-quarantine upload: reads the staged object, removes it, and hands the
/// bytes to the normal validation + quarantine handler so checks cannot be bypassed by presigning.
/// </summary>
public sealed class CompleteVehicleMediaUploadHandler(
    UploadVehicleMediaHandler uploadHandler,
    IMediaFileStore fileStore)
    : ICommandHandler<CompleteVehicleMediaUploadCommand, Result<VehicleMediaUploadDto>>
{
    private static readonly char[] InvalidNameChars = ['/', '\\', ':', '?', '#'];

    public async Task<Result<VehicleMediaUploadDto>> HandleAsync(
        CompleteVehicleMediaUploadCommand command,
        CancellationToken cancellationToken = default)
    {
        var storedName = command.StoredName?.Trim() ?? string.Empty;
        if (!IsValidStoredQuarantineName(storedName))
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.Validation(
                "media.upload.stored_name_invalid",
                "Stored upload name is invalid."));
        }

        var stagedFile = $"/media/quarantine/{storedName}";
        var bytes = await fileStore.ReadAsync(stagedFile, cancellationToken);
        if (bytes is null)
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.NotFound(
                "media.upload.not_found",
                "Uploaded object was not found in quarantine staging."));
        }

        // Remove the staged object in all outcomes; UploadVehicleMediaHandler writes the canonical
        // quarantine copy only after validation succeeds.
        await fileStore.DeleteAsync(stagedFile, cancellationToken);

        return await uploadHandler.HandleAsync(
            new UploadVehicleMediaCommand(
                command.VehicleId,
                command.FileName,
                bytes,
                command.Alt,
                command.Angle,
                command.Credit,
                command.License,
                command.SourceUrl,
                command.LicenseExpiresAt),
            cancellationToken);
    }

    internal static bool IsValidStoredQuarantineName(string storedName)
    {
        if (string.IsNullOrWhiteSpace(storedName)
            || storedName.Length > 140
            || storedName is "." or ".."
            || storedName.IndexOfAny(InvalidNameChars) >= 0
            || storedName.Contains("..", StringComparison.Ordinal))
        {
            return false;
        }

        var extension = Path.GetExtension(storedName).ToLowerInvariant();
        if (extension is not (".jpg" or ".jpeg" or ".png" or ".webp"))
        {
            return false;
        }

        var stem = Path.GetFileNameWithoutExtension(storedName);
        return stem.Length == 32 && stem.All(char.IsAsciiHexDigit);
    }
}
