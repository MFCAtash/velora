using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Domain.Payments;

/// <summary>
/// Hosted-checkout payment kind: a deposit, the full quotation total, or the remaining balance
/// after a paid deposit (final settlement; confirms finance like Full).
/// </summary>
public enum PaymentKind
{
    Deposit,
    Full,
    Balance,
}

/// <summary>
/// Provider-neutral payment lifecycle. No card data is ever stored: the provider hosts the
/// checkout page and only opaque provider identifiers and state live here (ADR-007, PCI SAQ-A).
/// </summary>
public enum PaymentIntentStatus
{
    Pending,
    Paid,
    Failed,
    Expired,
    Cancelled,
    Disputed,
    Refunded,
}

/// <summary>Allowed payment transitions. Terminal states never reopen; redelivery is idempotent.</summary>
public static class PaymentIntentStates
{
    public static bool CanTransition(PaymentIntentStatus from, PaymentIntentStatus to) => from switch
    {
        PaymentIntentStatus.Pending => to is PaymentIntentStatus.Paid or PaymentIntentStatus.Failed or PaymentIntentStatus.Expired or PaymentIntentStatus.Cancelled,
        PaymentIntentStatus.Paid => to is PaymentIntentStatus.Disputed or PaymentIntentStatus.Refunded,
        PaymentIntentStatus.Disputed => to is PaymentIntentStatus.Refunded,
        PaymentIntentStatus.Expired => to is PaymentIntentStatus.Paid,
        _ => false,
    };
}

/// <summary>
/// A hosted-checkout payment attempt tied to an immutable accepted quotation. The amount and
/// currency are copied from the quotation snapshot at creation; only signed provider webhooks or
/// explicit finance actions move the state. One active (Pending/Paid/Disputed) intent per
/// quotation + kind is enforced by a unique partial index (no double charge, no double intent).
/// </summary>
public sealed class PaymentIntent : AggregateRoot<Guid>, IAuditable
{
    public const int MaxProviderLength = 40;
    public const int MaxProviderPaymentIdLength = 200;
    public const int MaxCheckoutUrlLength = 2048;
    public const int MaxFailureReasonLength = 500;
    public const int MaxRefundReferenceLength = 200;
    public const int MaxDisputeNoteLength = 1000;

    private PaymentIntent()
    {
    }

    public Guid QuotationId { get; private set; }

    public Guid? OwnerUserId { get; private set; }

    public string Provider { get; private set; } = string.Empty;

    public string ProviderPaymentId { get; private set; } = string.Empty;

    public PaymentKind Kind { get; private set; }

    public decimal Amount { get; private set; }

    public string Currency { get; private set; } = string.Empty;

    public PaymentIntentStatus Status { get; private set; }

    public string CheckoutUrl { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? PaidAt { get; private set; }

    public string? FailureReason { get; private set; }

    public DateTimeOffset? RefundedAt { get; private set; }

    public string? RefundReference { get; private set; }

    public DateTimeOffset? DisputedAt { get; private set; }

    public string? DisputeNote { get; private set; }

    public static PaymentIntent Create(
        Guid id,
        Guid quotationId,
        Guid? ownerUserId,
        string provider,
        string providerPaymentId,
        PaymentKind kind,
        decimal amount,
        string currency,
        string checkoutUrl,
        DateTimeOffset expiresAt,
        DateTimeOffset now)
    {
        return new PaymentIntent
        {
            Id = id,
            QuotationId = quotationId,
            OwnerUserId = ownerUserId,
            Provider = Clean(provider, MaxProviderLength).ToLowerInvariant(),
            ProviderPaymentId = Clean(providerPaymentId, MaxProviderPaymentIdLength),
            Kind = kind,
            Amount = amount,
            Currency = Clean(currency, 3).ToUpperInvariant(),
            CheckoutUrl = Clean(checkoutUrl, MaxCheckoutUrlLength),
            Status = PaymentIntentStatus.Pending,
            ExpiresAt = expiresAt,
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    /// <summary>Idempotent: a redelivered success for an already-paid intent is a no-op.</summary>
    public Result MarkPaid(string providerPaymentId, DateTimeOffset paidAt, DateTimeOffset now)
    {
        if (!string.Equals(Clean(providerPaymentId, MaxProviderPaymentIdLength), ProviderPaymentId, StringComparison.Ordinal))
        {
            return Result.Failure(Error.Conflict("payment.provider_mismatch", "The provider payment id does not match this intent."));
        }

        if (Status == PaymentIntentStatus.Paid)
        {
            return Result.Success();
        }

        // A provider capture that lands just after local expiry is still real money:
        // accept it for reconciliation instead of losing the payment.
        if (Status is not (PaymentIntentStatus.Pending or PaymentIntentStatus.Expired))
        {
            return Result.Failure(Error.Conflict("payment.transition_invalid", $"Cannot mark a {Status} payment as paid."));
        }

        if (paidAt > now.AddMinutes(5))
        {
            return Result.Failure(Error.Validation("payment.paid_at_future", "Paid-at timestamp cannot be in the future."));
        }

        Status = PaymentIntentStatus.Paid;
        PaidAt = paidAt;
        FailureReason = null;
        UpdatedAt = now;
        return Result.Success();
    }

    public Result MarkFailed(string? reason, DateTimeOffset now)
    {
        if (Status == PaymentIntentStatus.Failed)
        {
            return Result.Success();
        }

        if (Status != PaymentIntentStatus.Pending)
        {
            return Result.Failure(Error.Conflict("payment.transition_invalid", $"Cannot mark a {Status} payment as failed."));
        }

        Status = PaymentIntentStatus.Failed;
        FailureReason = BlankToNull(Clean(reason, MaxFailureReasonLength));
        UpdatedAt = now;
        return Result.Success();
    }

    public Result MarkExpired(DateTimeOffset now)
    {
        if (Status == PaymentIntentStatus.Expired)
        {
            return Result.Success();
        }

        if (Status != PaymentIntentStatus.Pending)
        {
            return Result.Failure(Error.Conflict("payment.transition_invalid", $"Cannot expire a {Status} payment."));
        }

        Status = PaymentIntentStatus.Expired;
        UpdatedAt = now;
        return Result.Success();
    }

    /// <summary>Customer or staff cancellation while the checkout is still pending.</summary>
    public Result Cancel(DateTimeOffset now)
    {
        if (Status != PaymentIntentStatus.Pending)
        {
            return Result.Failure(Error.Conflict("payment.transition_invalid", $"Cannot cancel a {Status} payment."));
        }

        Status = PaymentIntentStatus.Cancelled;
        UpdatedAt = now;
        return Result.Success();
    }

    /// <summary>Chargeback/dispute opened by the provider after payment.</summary>
    public Result MarkDisputed(string? note, DateTimeOffset now)
    {
        if (Status == PaymentIntentStatus.Disputed)
        {
            return Result.Success();
        }

        if (Status != PaymentIntentStatus.Paid)
        {
            return Result.Failure(Error.Conflict("payment.transition_invalid", $"Cannot dispute a {Status} payment."));
        }

        Status = PaymentIntentStatus.Disputed;
        DisputedAt = now;
        DisputeNote = BlankToNull(Clean(note, MaxDisputeNoteLength));
        UpdatedAt = now;
        return Result.Success();
    }

    /// <summary>Refund recorded from the provider webhook or a finance-confirmed manual refund.</summary>
    public Result MarkRefunded(string reference, DateTimeOffset now)
    {
        if (Status == PaymentIntentStatus.Refunded)
        {
            return Result.Success();
        }

        if (Status is not (PaymentIntentStatus.Paid or PaymentIntentStatus.Disputed))
        {
            return Result.Failure(Error.Conflict("payment.transition_invalid", $"Cannot refund a {Status} payment."));
        }

        var cleanReference = Clean(reference, MaxRefundReferenceLength);
        if (cleanReference.Length == 0)
        {
            return Result.Failure(Error.Validation("payment.refund_reference_required", "A refund reference is required."));
        }

        Status = PaymentIntentStatus.Refunded;
        RefundReference = cleanReference;
        RefundedAt = now;
        UpdatedAt = now;
        return Result.Success();
    }

    public bool ExpireIfDue(DateTimeOffset now)
    {
        if (Status != PaymentIntentStatus.Pending || now < ExpiresAt)
        {
            return false;
        }

        Status = PaymentIntentStatus.Expired;
        UpdatedAt = now;
        return true;
    }

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static string? BlankToNull(string value) => value.Length == 0 ? null : value;
}

/// <summary>
/// Transactional inbox row for a verified provider webhook event. The unique
/// <c>(provider, provider_event_id)</c> key makes redelivery and racing deliveries effectively
/// once, and the row is written in the same transaction as the payment transition it produced.
/// </summary>
public sealed class PaymentWebhookReceipt : AggregateRoot<Guid>
{
    public const int MaxProviderLength = 40;
    public const int MaxEventIdLength = 200;
    public const int MaxEventTypeLength = 80;
    public const int MaxOutcomeLength = 60;

    private PaymentWebhookReceipt()
    {
    }

    public string Provider { get; private set; } = string.Empty;

    public string ProviderEventId { get; private set; } = string.Empty;

    public string EventType { get; private set; } = string.Empty;

    public Guid? PaymentIntentId { get; private set; }

    /// <summary>Processed / IgnoredUnsupported / IgnoredUnknownPayment.</summary>
    public string Outcome { get; private set; } = string.Empty;

    public DateTimeOffset ReceivedAt { get; private set; }

    public DateTimeOffset ProcessedAt { get; private set; }

    public static PaymentWebhookReceipt Create(
        Guid id,
        string provider,
        string providerEventId,
        string eventType,
        Guid? paymentIntentId,
        string outcome,
        DateTimeOffset now)
    {
        return new PaymentWebhookReceipt
        {
            Id = id,
            Provider = Clean(provider, MaxProviderLength).ToLowerInvariant(),
            ProviderEventId = Clean(providerEventId, MaxEventIdLength),
            EventType = Clean(eventType, MaxEventTypeLength),
            PaymentIntentId = paymentIntentId,
            Outcome = Clean(outcome, MaxOutcomeLength),
            ReceivedAt = now,
            ProcessedAt = now,
        };
    }

    private static string Clean(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }
}
