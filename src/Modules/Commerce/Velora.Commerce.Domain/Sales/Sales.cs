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
public sealed class PurchaseRequest : AggregateRoot<Guid>, IAuditable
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

    public string? AssignedTo { get; private set; }

    public DateTimeOffset? FollowUpAt { get; private set; }

    public string? LostReason { get; private set; }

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

    public Result MarkContacted(DateTimeOffset now) => Transition(PurchaseRequestStatus.Contacted, now);

    public Result MarkLost(string? reason, DateTimeOffset now)
    {
        var result = Transition(PurchaseRequestStatus.Lost, now);
        if (result.IsFailure) return result;
        var clean = (reason ?? string.Empty).Trim();
        LostReason = clean.Length == 0 ? null : clean[..Math.Min(clean.Length, 500)];
        return Result.Success();
    }

    public Result MarkClosed(DateTimeOffset now) => Transition(PurchaseRequestStatus.Closed, now);

    public Result Assign(string assignedTo, DateTimeOffset now)
    {
        var clean = assignedTo.Trim();
        if (clean.Length == 0) return Result.Failure(Error.Validation("purchase_request.assignee_required", "Assignee is required."));
        AssignedTo = clean[..Math.Min(clean.Length, 200)];
        UpdatedAt = now;
        return Result.Success();
    }

    public Result ScheduleFollowUp(DateTimeOffset followUpAt, DateTimeOffset now)
    {
        FollowUpAt = followUpAt;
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

/// <summary>
/// Manual MVP-0 finance confirmation. No card data; bank transfer proof is referenced only,
/// amount/currency are checked server-side against the immutable quotation snapshot.
/// </summary>
public sealed record FinanceConfirmationDetails(
    string BankTransferReference,
    decimal Amount,
    string Currency,
    DateTimeOffset PaidAt,
    string? ProofAssetId = null,
    string? ProofUrl = null,
    string? BankName = null,
    string? SenderName = null,
    string? Notes = null);

public sealed class Quotation : AggregateRoot<Guid>, IAuditable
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

    public DateTimeOffset? FinanceConfirmedAt { get; private set; }

    public string? FinanceConfirmedBy { get; private set; }

    public Guid? FinanceConfirmedByUserId { get; private set; }

    public string? BankTransferReference { get; private set; }

    public decimal? FinanceConfirmedAmount { get; private set; }

    public string? FinanceConfirmedCurrency { get; private set; }

    public string? FinanceProofAssetId { get; private set; }

    public string? FinanceProofUrl { get; private set; }

    public string? FinanceBankName { get; private set; }

    public string? FinanceSenderName { get; private set; }

    public DateTimeOffset? FinancePaidAt { get; private set; }

    public string? FinanceNotes { get; private set; }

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

    public Result ConfirmFinance(FinanceConfirmationDetails details, string confirmedBy, Guid? confirmedByUserId, DateTimeOffset now)
    {
        ArgumentNullException.ThrowIfNull(details);

        if (Status != QuotationStatus.Accepted && Status != QuotationStatus.Sent)
        {
            return Result.Failure(Error.Conflict("quotation.finance_invalid_status", $"Cannot confirm finance for a {Status} quotation."));
        }

        if (FinanceConfirmedAt is not null)
        {
            return Result.Failure(Error.Conflict("quotation.finance_already_confirmed", "Finance was already confirmed."));
        }

        var actor = Clean(confirmedBy, 200);
        if (actor.Length == 0) return Result.Failure(Error.Validation("quotation.finance_actor_required", "A named finance actor is required."));

        var bankTransferReference = Clean(details.BankTransferReference, 200);
        if (bankTransferReference.Length == 0) return Result.Failure(Error.Validation("quotation.bank_transfer_required", "Bank transfer reference is required."));

        if (details.Amount <= 0m)
        {
            return Result.Failure(Error.Validation("quotation.finance_amount_invalid", "Confirmed amount must be a finite positive amount."));
        }

        var currency = (details.Currency ?? string.Empty).Trim().ToUpperInvariant();
        if (currency.Length != 3 || !currency.All(char.IsLetter))
        {
            return Result.Failure(Error.Validation("quotation.finance_currency_invalid", "Currency must be a 3-letter ISO code."));
        }

        if (details.PaidAt > now)
        {
            return Result.Failure(Error.Validation("quotation.finance_paid_at_future", "Paid-at timestamp cannot be in the future."));
        }

        var proofAssetId = Clean(details.ProofAssetId, 200);
        var proofUrl = Clean(details.ProofUrl, 2048);
        if (proofUrl.Length > 0 && !IsSafeProofUrl(proofUrl))
        {
            return Result.Failure(Error.Validation("quotation.finance_proof_url_invalid", "Proof URL must be an absolute HTTPS URL without credentials."));
        }

        FinanceConfirmedAt = now;
        FinanceConfirmedBy = actor;
        FinanceConfirmedByUserId = confirmedByUserId;
        BankTransferReference = bankTransferReference;
        FinanceConfirmedAmount = details.Amount;
        FinanceConfirmedCurrency = currency;
        FinanceProofAssetId = proofAssetId.Length == 0 ? null : proofAssetId;
        FinanceProofUrl = proofUrl.Length == 0 ? null : proofUrl;
        FinanceBankName = BlankToNull(Clean(details.BankName, 200));
        FinanceSenderName = BlankToNull(Clean(details.SenderName, 200));
        FinancePaidAt = details.PaidAt;
        FinanceNotes = BlankToNull(Clean(details.Notes, 2000));
        return Result.Success();
    }

    /// <summary>
    /// MVP-1 hosted checkout: the provider confirmed the full quotation total. No bank transfer
    /// reference is stored; the provider payment id is recorded in the finance notes and the
    /// actor is recorded as <c>payment:{provider}</c>. Amount/currency are validated against the
    /// immutable snapshot by the caller before invoking this transition.
    /// </summary>
    public Result ConfirmFinanceByPayment(
        string provider,
        string providerPaymentId,
        decimal amount,
        string currency,
        DateTimeOffset paidAt,
        DateTimeOffset now)
    {
        if (Status != QuotationStatus.Accepted)
        {
            return Result.Failure(Error.Conflict("quotation.finance_invalid_status", $"Online payment requires an Accepted quotation, not {Status}."));
        }

        if (FinanceConfirmedAt is not null)
        {
            return Result.Failure(Error.Conflict("quotation.finance_already_confirmed", "Finance was already confirmed."));
        }

        var cleanProvider = Clean(provider, 60).ToLowerInvariant();
        var cleanProviderPaymentId = Clean(providerPaymentId, 200);
        if (cleanProvider.Length == 0 || cleanProviderPaymentId.Length == 0)
        {
            return Result.Failure(Error.Validation("quotation.finance_payment_reference_required", "A provider payment reference is required."));
        }

        if (amount <= 0m)
        {
            return Result.Failure(Error.Validation("quotation.finance_amount_invalid", "Confirmed amount must be a finite positive amount."));
        }

        var normalizedCurrency = (currency ?? string.Empty).Trim().ToUpperInvariant();
        if (normalizedCurrency.Length != 3 || !normalizedCurrency.All(char.IsLetter))
        {
            return Result.Failure(Error.Validation("quotation.finance_currency_invalid", "Currency must be a 3-letter ISO code."));
        }

        if (paidAt > now.AddMinutes(5))
        {
            return Result.Failure(Error.Validation("quotation.finance_paid_at_future", "Paid-at timestamp cannot be in the future."));
        }

        FinanceConfirmedAt = now;
        FinanceConfirmedBy = Clean($"payment:{cleanProvider}", 200);
        FinanceConfirmedByUserId = null;
        BankTransferReference = null;
        FinanceConfirmedAmount = amount;
        FinanceConfirmedCurrency = normalizedCurrency;
        FinanceProofAssetId = null;
        FinanceProofUrl = null;
        FinanceBankName = null;
        FinanceSenderName = null;
        FinancePaidAt = paidAt;
        FinanceNotes = Clean($"Hosted checkout {cleanProvider} ({cleanProviderPaymentId})", 2000);
        return Result.Success();
    }

    /// <summary>Scheduled expiry for unanswered sent quotations; terminal states are untouched.</summary>
    public bool ExpireIfDue(DateTimeOffset now)
    {
        if (Status != QuotationStatus.Sent || now < ExpiresAt) return false;
        Status = QuotationStatus.Expired;
        return true;
    }

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static string? BlankToNull(string value) => value.Length == 0 ? null : value;

    private static bool IsSafeProofUrl(string value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri)) return false;
        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)) return false;
        if (!string.IsNullOrEmpty(uri.UserInfo)) return false;
        return !string.IsNullOrWhiteSpace(uri.Host);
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
