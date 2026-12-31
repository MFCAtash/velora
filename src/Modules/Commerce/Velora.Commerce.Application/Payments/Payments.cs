using Velora.BuildingBlocks.Domain;

namespace Velora.Commerce.Application.Payments;

public sealed record PaymentIntentDto(
    Guid Id,
    Guid QuotationId,
    Guid? OwnerUserId,
    string Provider,
    string ProviderPaymentId,
    string Kind,
    decimal Amount,
    string Currency,
    string Status,
    string CheckoutUrl,
    DateTimeOffset ExpiresAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    DateTimeOffset? PaidAt,
    string? FailureReason,
    DateTimeOffset? RefundedAt,
    string? RefundReference,
    DateTimeOffset? DisputedAt,
    string? DisputeNote);

public sealed record CreatePaymentIntentInput(Guid QuotationId, string? Kind = null);

public sealed record ManualPaymentActionInput(string Reference, string? Note = null);

/// <summary>Provider-neutral hosted checkout request. Carries no card data and no secrets.</summary>
public sealed record HostedCheckoutRequest(
    Guid PaymentIntentId,
    Guid QuotationId,
    string Reference,
    decimal Amount,
    string Currency,
    string Kind);

public sealed record HostedCheckoutSession(
    string ProviderPaymentId,
    string CheckoutUrl,
    DateTimeOffset ExpiresAt);

/// <summary>
/// The payment adapter seam required by ADR-007 (MVP-1 Hosted Checkout, no card storage).
/// A concrete PSP adapter is added after the two-provider evaluation; until then the only
/// registered adapter is the non-production demo provider, and production refuses to boot
/// with it. Each adapter owns provider-specific checkout creation and signature verification.
/// </summary>
public interface IPaymentMethod
{
    /// <summary>Stable lowercase provider key used in routes, rows and webhook consumers.</summary>
    string Provider { get; }

    Task<Result<HostedCheckoutSession>> CreateHostedCheckoutAsync(
        HostedCheckoutRequest request,
        CancellationToken cancellationToken = default);
}

/// <summary>Verifies the raw provider webhook signature with replay-window protection.</summary>
public interface IPaymentWebhookVerifier
{
    bool TryVerify(string rawBody, string? signatureHeader, DateTimeOffset now, out string errorCode);
}

/// <summary>
/// Optional adapter capability: provider-initiated refunds. Adapters that implement it call the
/// provider refund API during finance refund; adapters without it keep the manual/reconciliation
/// path (MVP-0 bank transfer and the non-production demo provider).
/// </summary>
public interface IPaymentRefundGateway
{
    Task<Result<string>> RefundAsync(
        string providerPaymentId,
        decimal amount,
        string currency,
        string reference,
        CancellationToken cancellationToken = default);
}

/// <summary>
/// Optional adapter capability: maps a provider-specific webhook payload into the normalized
/// <see cref="PaymentWebhookEvent"/> shape. The raw body is signature-verified before this runs.
/// </summary>
public interface IPaymentWebhookEventParser
{
    PaymentWebhookEvent? ParseWebhookEvent(string rawBody);
}

/// <summary>Decoded provider webhook event (signed, raw body is verified before parsing).</summary>
public sealed record PaymentWebhookEvent(
    string? Id,
    string? Type,
    string? ProviderPaymentId,
    decimal? Amount,
    string? Currency,
    DateTimeOffset? OccurredAt,
    string? Reason = null,
    string? RefundReference = null);

public sealed record PaymentWebhookResult(
    string EventId,
    string Outcome,
    Guid? PaymentIntentId,
    string? Status);

/// <summary>
/// MVP-1 payment slice: create/idempotently reuse a hosted checkout intent for an accepted
/// quotation, process signed webhook events exactly once, expose owner-scoped reads, and provide
/// a finance reconciliation CSV. Escrow, automatic refunds and KYC/sanctions stay C1 (ADR-007).
/// </summary>
public interface IPaymentService
{
    Task<Result<PaymentIntentDto>> CreateIntentAsync(
        Guid? actorUserId,
        bool isStaff,
        string actor,
        CreatePaymentIntentInput input,
        CancellationToken cancellationToken = default);

    Task<Result<PaymentIntentDto>> GetIntentAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<PaymentIntentDto>>> ListMyIntentsAsync(Guid ownerUserId, CancellationToken cancellationToken = default);

    Task<Result<IReadOnlyList<PaymentIntentDto>>> ListIntentsAsync(CancellationToken cancellationToken = default);

    Task<Result<string>> ExportReconciliationCsvAsync(CancellationToken cancellationToken = default);

    /// <summary>Renders the final payment invoice PDF for the owner or staff (anti-IDOR 404).</summary>
    Task<Result<byte[]>> RenderInvoicePdfAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default);

    Task<Result<PaymentIntentDto>> MarkRefundedAsync(
        Guid id,
        ManualPaymentActionInput input,
        string actor,
        CancellationToken cancellationToken = default);

    Task<Result<PaymentIntentDto>> MarkDisputedAsync(
        Guid id,
        ManualPaymentActionInput input,
        string actor,
        CancellationToken cancellationToken = default);

    Task<Result<PaymentWebhookResult>> HandleWebhookAsync(
        string provider,
        string rawBody,
        string? signatureHeader,
        CancellationToken cancellationToken = default);
}
