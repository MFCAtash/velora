using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Sales;

public enum PurchaseRequestStatus
{
    Received,
    Contacted,
    Quoted,
    Accepted,
    Lost,
    Closed,
}

public enum QuotationStatus
{
    Sent,
    Accepted,
    Rejected,
    Expired,
}

/// <summary>
/// CRM pipeline stage transitions are additive; terminal states never silently reopen.
/// </summary>
public static class PurchaseRequestStates
{
    public static bool CanTransition(PurchaseRequestStatus from, PurchaseRequestStatus to) => from switch
    {
        PurchaseRequestStatus.Received => to is PurchaseRequestStatus.Contacted or PurchaseRequestStatus.Quoted or PurchaseRequestStatus.Lost or PurchaseRequestStatus.Closed,
        PurchaseRequestStatus.Contacted => to is PurchaseRequestStatus.Quoted or PurchaseRequestStatus.Lost or PurchaseRequestStatus.Closed,
        PurchaseRequestStatus.Quoted => to is PurchaseRequestStatus.Accepted or PurchaseRequestStatus.Lost or PurchaseRequestStatus.Closed,
        _ => false,
    };
}

/// <summary>
/// A customer request to purchase a specific verified vehicle. Carries contact details (PII) —
/// never card data, secrets, or VIN invented outside Catalog. No price here; pricing is created
/// only on a staff verified <see cref="Quotation"/>.
/// </summary>
public sealed class PurchaseRequest : AggregateRoot<Guid>
{
    public const int MaxNoteLength = 2000;
    public const int MaxNameLength = 120;
    public const int MaxEmailLength = 320;
    public const int MaxPhoneLength = 32;

    private PurchaseRequest()
    {
    }

    public Guid? OwnerUserId { get; private set; }

    public string VehicleId { get; private set; } = string.Empty;

    public string CustomerName { get; private set; } = string.Empty;

    public string CustomerEmail { get; private set; } = string.Empty;

    public string CustomerPhone { get; private set; } = string.Empty;

    public string Note { get; private set; } = string.Empty;

    public PurchaseRequestStatus Status { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static PurchaseRequest Create(
        Guid id,
        Guid? ownerUserId,
        string vehicleId,
        string customerName,
        string customerEmail,
        string customerPhone,
        string? note,
        DateTimeOffset now)
    {
        return new PurchaseRequest
        {
            Id = id,
            OwnerUserId = ownerUserId,
            VehicleId = vehicleId.Trim(),
            CustomerName = customerName.Trim(),
            CustomerEmail = customerEmail.Trim(),
            CustomerPhone = customerPhone.Trim(),
            Note = (note ?? string.Empty).Trim(),
            Status = PurchaseRequestStatus.Received,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    public Result Transition(PurchaseRequestStatus to, DateTimeOffset now)
    {
        if (!PurchaseRequestStates.CanTransition(Status, to))
        {
            return Result.Failure(Error.Conflict("purchase_request.transition_invalid", $"Cannot move from {Status} to {to}."));
        }

        Status = to;
        UpdatedAt = now;
        return Result.Success();
    }
}

/// <summary>
/// Immutable quotation snapshot. Once sent, the priced content can no longer change; expiry and
/// accept/reject are the only permitted transitions. Content is integrity-protected with SHA-256;
/// human verification of price/source/provenance is mandatory before staff creates it.
/// </summary>
public sealed record QuotationSnapshot(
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

public sealed class Quotation : AggregateRoot<Guid>
{
    public const int DefaultValidDays = 14;

    private Quotation()
    {
    }

    public Guid PurchaseRequestId { get; private set; }

    public Guid? OwnerUserId { get; private set; }

    public string Reference { get; private set; } = string.Empty;

    public QuotationStatus Status { get; private set; }

    public string SnapshotJson { get; private set; } = "{}";

    public string ContentSha256 { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? RespondedAt { get; private set; }

    public string CreatedBy { get; private set; } = string.Empty;

    public string? RespondedBy { get; private set; }

    public static Quotation Create(
        Guid id,
        Guid purchaseRequestId,
        Guid? ownerUserId,
        string reference,
        string snapshotJson,
        string contentSha256,
        string createdBy,
        DateTimeOffset now,
        int validDays = DefaultValidDays)
    {
        return new Quotation
        {
            Id = id,
            PurchaseRequestId = purchaseRequestId,
            OwnerUserId = ownerUserId,
            Reference = reference,
            Status = QuotationStatus.Sent,
            SnapshotJson = snapshotJson,
            ContentSha256 = contentSha256,
            CreatedBy = createdBy,
            CreatedAt = now,
            ExpiresAt = now.AddDays(validDays),
        };
    }

    public Result Accept(string respondedBy, DateTimeOffset now)
    {
        if (Status == QuotationStatus.Accepted)
        {
            return Result.Failure(Error.Conflict("quotation.already_accepted", "The quotation was already accepted."));
        }

        if (Status != QuotationStatus.Sent)
        {
            return Result.Failure(Error.Conflict("quotation.transition_invalid", $"Cannot accept a {Status} quotation."));
        }

        if (now >= ExpiresAt)
        {
            Status = QuotationStatus.Expired;
            return Result.Failure(Error.Conflict("quotation.expired", "The quotation has expired."));
        }

        Status = QuotationStatus.Accepted;
        RespondedAt = now;
        RespondedBy = respondedBy;
        return Result.Success();
    }

    public Result Reject(string respondedBy, DateTimeOffset now)
    {
        if (Status != QuotationStatus.Sent && Status != QuotationStatus.Expired)
        {
            return Result.Failure(Error.Conflict("quotation.transition_invalid", $"Cannot reject a {Status} quotation."));
        }

        Status = QuotationStatus.Rejected;
        RespondedAt = now;
        RespondedBy = respondedBy;
        return Result.Success();
    }
}

/// <summary>Append-only CRM activity log for a purchase request (lead). No card data; no secrets.</summary>
public sealed class CrmActivity : AggregateRoot<Guid>
{
    private CrmActivity()
    {
    }

    public Guid PurchaseRequestId { get; private set; }

    public string Type { get; private set; } = string.Empty;

    public string Actor { get; private set; } = string.Empty;

    public string Summary { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public static CrmActivity Create(Guid id, Guid purchaseRequestId, string type, string actor, string summary, DateTimeOffset now) => new()
    {
        Id = id,
        PurchaseRequestId = purchaseRequestId,
        Type = type,
        Actor = actor,
        Summary = summary,
        CreatedAt = now,
    };
}
