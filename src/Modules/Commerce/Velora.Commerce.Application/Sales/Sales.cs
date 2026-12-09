using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Application.Sales;

public sealed record PurchaseRequestDto(
    Guid Id,
    Guid? OwnerUserId,
    string VehicleId,
    string CustomerName,
    string CustomerEmail,
    string CustomerPhone,
    string Note,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record QuotationSnapshotDto(
    string VehicleId,
    string BrandName,
    string ModelName,
    int ModelYear,
    string TrimName,
    string Currency,
    decimal BasePrice,
    decimal AdditionalPrice,
    decimal Tax,
    decimal Total,
    string PriceVerifiedBy,
    DateTimeOffset PriceVerifiedAt,
    string Notes);

public sealed record QuotationDto(
    Guid Id,
    Guid PurchaseRequestId,
    Guid? OwnerUserId,
    string Reference,
    string Status,
    QuotationSnapshotDto Snapshot,
    string ContentSha256,
    DateTimeOffset CreatedAt,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? RespondedAt,
    string CreatedBy,
    string? RespondedBy);

public sealed record CrmActivityDto(
    Guid Id,
    Guid PurchaseRequestId,
    string Type,
    string Actor,
    string Summary,
    DateTimeOffset CreatedAt);

public sealed record CreatePurchaseRequestInput(
    string VehicleId,
    string CustomerName,
    string CustomerEmail,
    string CustomerPhone,
    string? Note);

public sealed record CreateQuotationInput(
    string BrandName,
    string ModelName,
    int? ModelYear,
    string TrimName,
    string Currency,
    decimal BasePrice,
    decimal AdditionalPrice,
    decimal Tax,
    string PriceVerifiedBy, // audit identity comes from the caller; staff attests verified price
    string Notes);

public interface ISalesService
{
    Task<Result<PurchaseRequestDto>> CreatePurchaseRequestAsync(
        Guid? ownerUserId,
        CreatePurchaseRequestInput input,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<PurchaseRequestDto>>> ListLeadsAsync(CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> GetLeadAsync(Guid id, CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> CreateQuotationAsync(
        Guid purchaseRequestId,
        CreateQuotationInput input,
        string createdBy,
        CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> GetQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<QuotationDto>>> ListQuotationsAsync(CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> AcceptQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> RejectQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<QuotationDto>>> ListMyQuotationsAsync(Guid ownerUserId, CancellationToken cancellationToken = default);

    Task<Result<string>> RenderQuotationDocumentHtmlAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default);

    Task<Result<string>> ListLeadsCsvAsync(CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<CrmActivityDto>>> ListCrmActivitiesAsync(Guid purchaseRequestId, CancellationToken cancellationToken = default);
}
