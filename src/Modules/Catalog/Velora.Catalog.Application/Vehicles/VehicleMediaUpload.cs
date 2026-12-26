using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Validates and quarantines an uploaded vehicle image (B-06). The file is magic-byte checked,
/// size/dimension bounded and decode-probed before it is stored; it starts unverified and
/// invisible until scanning + processing succeed.
/// </summary>
public sealed record UploadVehicleMediaCommand(
    string VehicleId,
    string? FileName,
    byte[] Bytes,
    string? Alt,
    string? Angle,
    string? Credit,
    string? License,
    string? SourceUrl,
    string? LicenseExpiresAt) : ICommand<Result<VehicleMediaUploadDto>>;

public sealed class UploadVehicleMediaHandler(
    IVehicleRepository vehicles,
    IVehicleMediaRepository media,
    IMediaFileStore fileStore,
    IMediaImageProcessor imageProcessor,
    IUnitOfWork unitOfWork)
    : ICommandHandler<UploadVehicleMediaCommand, Result<VehicleMediaUploadDto>>
{
    public const int MaxUploadBytes = 10 * 1024 * 1024;
    public const int MaxDimension = 8000;

    public async Task<Result<VehicleMediaUploadDto>> HandleAsync(
        UploadVehicleMediaCommand command,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetByIdAsync(command.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        if (command.Bytes is null || command.Bytes.Length == 0)
        {
            return Failure("media.file.empty", "Uploaded file is empty.");
        }

        if (command.Bytes.Length > MaxUploadBytes)
        {
            return Failure("media.file.too_large", $"Uploaded file exceeds {MaxUploadBytes} bytes.");
        }

        if (string.IsNullOrWhiteSpace(command.Alt) || command.Alt.Trim().Length > 512)
        {
            return Failure("media.alt.invalid", "Alt text is required and must be at most 512 characters.");
        }

        if (DetectImage(command.Bytes) is null)
        {
            return Failure("media.file.unsupported_type", "Only JPEG, PNG and WebP images are accepted.");
        }

        var probe = imageProcessor.Probe(command.Bytes);
        if (probe is null)
        {
            return Failure("media.file.corrupt", "Uploaded file is not a decodable image.");
        }

        if (probe.Width > MaxDimension || probe.Height > MaxDimension)
        {
            return Failure("media.file.dimensions_too_large", $"Image dimensions must be at most {MaxDimension}px per side.");
        }

        DateTimeOffset? licenseExpiresAt = null;
        if (!string.IsNullOrWhiteSpace(command.LicenseExpiresAt))
        {
            if (!DateOnly.TryParseExact(
                    command.LicenseExpiresAt.Trim(), "yyyy-MM-dd",
                    CultureInfo.InvariantCulture, DateTimeStyles.None, out var expiry))
            {
                return Failure("media.license_expires_at.invalid", "License expiry must use yyyy-MM-dd.");
            }

            licenseExpiresAt = new DateTimeOffset(expiry.ToDateTime(TimeOnly.MinValue), TimeSpan.Zero);
        }

        var storedName = await fileStore.SaveQuarantineAsync(command.Bytes, probe.Extension, cancellationToken);
        var checksum = Convert.ToHexString(SHA256.HashData(command.Bytes)).ToLowerInvariant();
        var upload = VehicleMedia.ForUpload(
            vehicle.Id,
            $"/media/quarantine/{storedName}",
            command.Alt.Trim(),
            NormalizeOptional(command.Angle),
            NormalizeOptional(command.Credit),
            NormalizeOptional(command.License),
            NormalizeOptional(command.SourceUrl),
            licenseExpiresAt,
            probe.ContentType,
            command.Bytes.Length,
            probe.Width,
            probe.Height,
            SanitizeFileName(command.FileName),
            checksum);

        media.Add(upload);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(ToDto(upload));
    }

    internal static readonly JsonSerializerOptions VariantSerializerOptions = new(JsonSerializerDefaults.Web);

    internal static VehicleMediaUploadDto ToDto(VehicleMedia media) => new(
        media.Id,
        media.VehicleId,
        media.File,
        media.Status.ToString(),
        media.ContentType,
        media.SizeBytes,
        media.Width,
        media.Height,
        media.AccentColor,
        media.Blurhash,
        ParseVariants(media.VariantsJson),
        media.ExifRemoved);

    internal static IReadOnlyDictionary<string, VehicleMediaVariantDto> ParseVariants(string? variantsJson)
    {
        if (string.IsNullOrWhiteSpace(variantsJson) || variantsJson == "{}")
        {
            return new Dictionary<string, VehicleMediaVariantDto>();
        }

        try
        {
            return JsonSerializer.Deserialize<Dictionary<string, VehicleMediaVariantDto>>(
                    variantsJson, VariantSerializerOptions)
                ?? new Dictionary<string, VehicleMediaVariantDto>();
        }
        catch (JsonException)
        {
            return new Dictionary<string, VehicleMediaVariantDto>();
        }
    }

    public static (string ContentType, string Extension)? DetectImage(byte[] bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return ("image/jpeg", ".jpg");
        }

        if (bytes.Length >= 8
            && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
            && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return ("image/png", ".png");
        }

        if (bytes.Length >= 12
            && bytes[0] == (byte)'R' && bytes[1] == (byte)'I' && bytes[2] == (byte)'F' && bytes[3] == (byte)'F'
            && bytes[8] == (byte)'W' && bytes[9] == (byte)'E' && bytes[10] == (byte)'B' && bytes[11] == (byte)'P')
        {
            return ("image/webp", ".webp");
        }

        return null;
    }

    private static string SanitizeFileName(string? fileName)
    {
        var name = Path.GetFileName(fileName ?? string.Empty).Trim();
        if (name.Length == 0)
        {
            return "upload";
        }

        return name.Length > 255 ? name[..255] : name;
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static Result<VehicleMediaUploadDto> Failure(string code, string message) =>
        Result.Failure<VehicleMediaUploadDto>(Error.Validation(code, message));
}

/// <summary>
/// Scans a quarantined upload and, only when clean, derives the served WebP (B-06).
/// An unavailable scanner leaves the file quarantined; infected files are rejected and never served.
/// </summary>
public sealed record ProcessVehicleMediaCommand(string VehicleId, long MediaId)
    : ICommand<Result<VehicleMediaUploadDto>>;

public sealed class ProcessVehicleMediaHandler(
    IVehicleMediaRepository media,
    IMediaFileStore fileStore,
    IMediaScanner scanner,
    IMediaImageProcessor imageProcessor,
    IUnitOfWork unitOfWork)
    : ICommandHandler<ProcessVehicleMediaCommand, Result<VehicleMediaUploadDto>>
{
    public async Task<Result<VehicleMediaUploadDto>> HandleAsync(
        ProcessVehicleMediaCommand command,
        CancellationToken cancellationToken = default)
    {
        var upload = await media.GetByVehicleAndIdAsync(command.VehicleId, command.MediaId, cancellationToken);
        if (upload is null)
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.NotFound("media.not_found", "Vehicle media was not found."));
        }

        if (upload.Status == MediaStatus.Processed)
        {
            return Result.Success(UploadVehicleMediaHandler.ToDto(upload));
        }

        if (upload.Status != MediaStatus.Quarantined)
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.Validation(
                "media.not_quarantined", "Only quarantined uploads can be processed."));
        }

        var bytes = await fileStore.ReadAsync(upload.File, cancellationToken);
        if (bytes is null)
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.Failure(
                "media.storage.missing", "Quarantined file could not be read from storage."));
        }

        var scan = await scanner.ScanAsync(bytes, upload.OriginalFileName ?? upload.File, cancellationToken);
        if (scan.Outcome == MediaScanOutcome.Unavailable)
        {
            return Result.Failure<VehicleMediaUploadDto>(Error.Failure(
                "media.scan.unavailable", $"Media remains quarantined: {scan.Detail}"));
        }

        if (scan.Outcome == MediaScanOutcome.Infected)
        {
            upload.MarkRejected();
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return Result.Success(UploadVehicleMediaHandler.ToDto(upload));
        }

        var processed = await imageProcessor.ProcessAsync(bytes, cancellationToken);
        var storedName = await fileStore.SaveProcessedAsync(processed.WebPBytes, cancellationToken);
        var heroUrl = fileStore.GetProcessedPublicUrl(storedName);
        var variants = new Dictionary<string, VehicleMediaVariantDto>(StringComparer.Ordinal)
        {
            ["hero"] = new(heroUrl, processed.Width, processed.Height),
        };

        foreach (var variant in processed.Variants)
        {
            if (string.IsNullOrWhiteSpace(variant.Name)
                || string.Equals(variant.Name, "hero", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var variantStoredName = await fileStore.SaveProcessedAsync(variant.WebPBytes, cancellationToken);
            variants[variant.Name] = new(
                fileStore.GetProcessedPublicUrl(variantStoredName), variant.Width, variant.Height);
        }

        var variantsJson = JsonSerializer.Serialize(variants, UploadVehicleMediaHandler.VariantSerializerOptions);
        upload.MarkProcessed(
            heroUrl,
            processed.Width,
            processed.Height,
            processed.AccentColor,
            processed.Blurhash,
            variantsJson,
            processed.ExifRemoved);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(UploadVehicleMediaHandler.ToDto(upload));
    }
}
