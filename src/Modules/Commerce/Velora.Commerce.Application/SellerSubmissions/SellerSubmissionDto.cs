using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Application.SellerSubmissions;

/// <summary>Private photo metadata attached to a seller submission (binary is served separately).</summary>
public sealed record SellerSubmissionPhotoDto(
    Guid Id,
    string OriginalName,
    string ContentType,
    long SizeBytes,
    int Width,
    int Height,
    string Slot,
    int SortOrder);

/// <summary>
/// Full seller submission read model (owner or authorized staff only). Contains the seller's
/// explicitly supplied VIN and contact-free vehicle details; never returned publicly.
/// </summary>
public sealed record SellerSubmissionDto(
    Guid Id,
    string Reference,
    Guid OwnerUserId,
    string Status,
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
    string Currency,
    IReadOnlyList<SellerSubmissionPhotoDto> Photos,
    DateTimeOffset SubmittedAt,
    DateTimeOffset? ReviewedAt,
    string? ReviewedBy,
    string? ReviewReason,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    int Revision)
{
    public static SellerSubmissionDto FromDomain(SellerSubmission submission) => new(
        submission.Id,
        submission.Reference,
        submission.OwnerUserId,
        submission.Status.ToString(),
        submission.Make,
        submission.Model,
        submission.Trim,
        submission.Year,
        submission.MileageKm,
        submission.Vin,
        submission.Color,
        submission.BodyType,
        submission.Transmission,
        submission.FuelType,
        submission.Location,
        submission.Description,
        submission.AskingPrice,
        submission.Currency,
        submission.Photos
            .OrderBy(photo => photo.SortOrder)
            .Select(photo => new SellerSubmissionPhotoDto(
                photo.Id,
                photo.OriginalName,
                photo.ContentType,
                photo.SizeBytes,
                photo.Width,
                photo.Height,
                photo.Slot,
                photo.SortOrder))
            .ToList(),
        submission.SubmittedAt,
        submission.ReviewedAt,
        submission.ReviewedBy,
        submission.ReviewReason,
        submission.CreatedAt,
        submission.UpdatedAt,
        submission.Revision);
}

/// <summary>Lean list/queue row (no VIN or free-text description).</summary>
public sealed record SellerSubmissionSummaryDto(
    Guid Id,
    string Reference,
    Guid OwnerUserId,
    string Status,
    string Make,
    string Model,
    string? Trim,
    int Year,
    int? MileageKm,
    decimal? AskingPrice,
    string Currency,
    int PhotoCount,
    Guid? CoverPhotoId,
    DateTimeOffset SubmittedAt,
    DateTimeOffset? ReviewedAt,
    string? ReviewReason,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    int Revision)
{
    public static SellerSubmissionSummaryDto FromDomain(SellerSubmission submission)
    {
        var cover = submission.Photos
            .OrderBy(photo => photo.SortOrder)
            .FirstOrDefault();
        return new SellerSubmissionSummaryDto(
            submission.Id,
            submission.Reference,
            submission.OwnerUserId,
            submission.Status.ToString(),
            submission.Make,
            submission.Model,
            submission.Trim,
            submission.Year,
            submission.MileageKm,
            submission.AskingPrice,
            submission.Currency,
            submission.Photos.Count,
            cover?.Id,
            submission.SubmittedAt,
            submission.ReviewedAt,
            submission.ReviewReason,
            submission.CreatedAt,
            submission.UpdatedAt,
            submission.Revision);
    }
}

/// <summary>Strong ETag helper for seller submission optimistic concurrency (If-Match).</summary>
public static class SellerSubmissionConcurrency
{
    public static string ETag(Guid id, int revision) => $"\"seller-submission-{id}-{revision}\"";

    public static string ETag(SellerSubmission submission) => ETag(submission.Id, submission.Revision);
}

/// <summary>A processed, staged private photo awaiting inclusion in a submission.</summary>
public sealed record SellerPhotoUploadDto(
    Guid Id,
    string OriginalName,
    string ContentType,
    long SizeBytes,
    int Width,
    int Height,
    DateTimeOffset CreatedAt);

/// <summary>Resolved private photo reference returned by the authorization query.</summary>
public sealed record SellerPhotoContent(string File, string ContentType);
