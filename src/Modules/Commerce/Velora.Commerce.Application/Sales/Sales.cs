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
    DateTimeOffset UpdatedAt,
    string? AssignedTo = null,
    DateTimeOffset? FollowUpAt = null,
    string? LostReason = null);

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
    string? RespondedBy,
    DateTimeOffset? FinanceConfirmedAt = null,
    string? FinanceConfirmedBy = null,
    Guid? FinanceConfirmedByUserId = null,
    string? BankTransferReference = null,
    decimal? FinanceConfirmedAmount = null,
    string? FinanceConfirmedCurrency = null,
    string? FinanceProofAssetId = null,
    string? FinanceProofUrl = null,
    string? FinanceBankName = null,
    string? FinanceSenderName = null,
    DateTimeOffset? FinancePaidAt = null,
    string? FinanceNotes = null);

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

public sealed record ConfirmFinanceInput(
    string BankTransferReference,
    decimal Amount,
    string Currency,
    DateTimeOffset PaidAt,
    string? ProofAssetId = null,
    string? ProofUrl = null,
    string? BankName = null,
    string? SenderName = null,
    string? Notes = null);

/// <summary>
/// Data scope for sales/order reads and mutations. When <see cref="RestrictedToAssigned"/> is
/// true (the SalesAgent role without a broader role), only records whose lead is assigned to the
/// caller's email or user id are visible/actionable. Managers/Admin/Support receive an
/// unrestricted scope; ownership for customers is still enforced separately by OwnerUserId.
/// </summary>
public sealed record SalesActorScope(Guid? ActorUserId, string? ActorEmail, bool RestrictedToAssigned)
{
    public static SalesActorScope Unrestricted { get; } = new(null, null, false);

    public string[] AssignedToCandidates()
    {
        if (!RestrictedToAssigned) return [];
        var values = new List<string>();
        if (!string.IsNullOrWhiteSpace(ActorEmail)) values.Add(ActorEmail.Trim().ToLowerInvariant());
        if (ActorUserId is { } id) values.Add(id.ToString().ToLowerInvariant());
        return values.Distinct(StringComparer.Ordinal).ToArray();
    }

    /// <summary>
    /// Lowercased candidates escaped for use as <c>ILIKE</c> patterns. The escape character is
    /// backslash (<c>ILike(column, pattern, "\\")</c>), so an email containing <c>_</c> or <c>%</c>
    /// matches only itself and never acts as a wildcard.
    /// </summary>
    public string[] AssignedToLikePatterns() =>
        AssignedToCandidates().Select(EscapeLikePattern).ToArray();

    public static string EscapeLikePattern(string value) =>
        value
            .Replace("\\", "\\\\", StringComparison.Ordinal)
            .Replace("%", "\\%", StringComparison.Ordinal)
            .Replace("_", "\\_", StringComparison.Ordinal);

    public bool AllowsAssignment(string? assignedTo)
    {
        if (!RestrictedToAssigned) return true;
        if (string.IsNullOrWhiteSpace(assignedTo)) return false;
        var value = assignedTo.Trim();
        return (!string.IsNullOrWhiteSpace(ActorEmail)
                && string.Equals(value, ActorEmail.Trim(), StringComparison.OrdinalIgnoreCase))
            || (ActorUserId is { } id
                && string.Equals(value, id.ToString(), StringComparison.OrdinalIgnoreCase));
    }
}

public interface ISalesService
{
    Task<Result<PurchaseRequestDto>> CreatePurchaseRequestAsync(
        Guid? ownerUserId,
        CreatePurchaseRequestInput input,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<PurchaseRequestDto>>> ListLeadsAsync(SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> GetLeadAsync(Guid id, CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> CreateQuotationAsync(
        Guid purchaseRequestId,
        CreateQuotationInput input,
        string createdBy,
        SalesActorScope scope,
        CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> GetQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        SalesActorScope scope,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<QuotationDto>>> ListQuotationsAsync(SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> AcceptQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        SalesActorScope scope,
        CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> RejectQuotationAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        string respondedBy,
        SalesActorScope scope,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<QuotationDto>>> ListMyQuotationsAsync(Guid ownerUserId, CancellationToken cancellationToken = default);

    Task<Result<string>> RenderQuotationDocumentHtmlAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        SalesActorScope scope,
        CancellationToken cancellationToken = default);

    Task<Result<byte[]>> RenderQuotationDocumentPdfAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        SalesActorScope scope,
        CancellationToken cancellationToken = default);

    Task<Result<string>> ListLeadsCsvAsync(SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<string>> ListFinanceConfirmationsCsvAsync(CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<CrmActivityDto>>> ListCrmActivitiesAsync(Guid purchaseRequestId, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> MarkContactedAsync(Guid id, string actor, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> MarkLostAsync(Guid id, string actor, string? reason, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> MarkClosedAsync(Guid id, string actor, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> AssignLeadAsync(Guid id, string actor, string assignedTo, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<PurchaseRequestDto>> ScheduleFollowUpAsync(Guid id, string actor, DateTimeOffset followUpAt, SalesActorScope scope, CancellationToken cancellationToken = default);

    Task<Result<QuotationDto>> ConfirmFinanceAsync(
        Guid id,
        ConfirmFinanceInput input,
        string confirmedBy,
        Guid? confirmedByUserId,
        CancellationToken cancellationToken = default);
}
