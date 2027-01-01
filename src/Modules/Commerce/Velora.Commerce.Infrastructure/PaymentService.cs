using System.Globalization;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Contracts;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Application.Payments;
using Velora.Commerce.Contracts.Events;
using Velora.Commerce.Domain.Payments;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// MVP-1 hosted checkout: creates deposit/full payment intents from an immutable accepted
/// quotation, applies signed provider webhooks exactly once in a single transaction with a
/// receipt inbox row, auto-confirms finance on a full payment (starting the order saga through
/// the outbox), exposes owner-scoped reads, and exports a reconciliation CSV.
/// No card data is accepted or stored anywhere; escrow, automatic refunds and KYC/sanctions
/// remain C1 per ADR-007.
/// </summary>
public sealed class PaymentService(
    CommerceDbContext dbContext,
    IClock clock,
    IPaymentMethod paymentMethod,
    IPaymentWebhookVerifier webhookVerifier,
    IOptions<PaymentsOptions> options,
    ILogger<PaymentService> logger) : IPaymentService
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task<Result<PaymentIntentDto>> CreateIntentAsync(
        Guid? actorUserId,
        bool isStaff,
        string actor,
        CreatePaymentIntentInput input,
        CancellationToken cancellationToken = default)
    {
        if (input is null)
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.request_required", "Request body required."));
        }

        if (!TryParseKind(input.Kind, out var kind))
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.kind_invalid", "Kind must be 'Deposit', 'Full' or 'Balance'."));
        }

        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(q => q.Id == input.QuotationId, cancellationToken);
        if (quotation is null || (!isStaff && quotation.OwnerUserId != actorUserId))
        {
            // Anti-IDOR: no existence leak for non-owners.
            return Result.Failure<PaymentIntentDto>(Error.NotFound("quotation.not_found", "The quotation was not found."));
        }

        var snapshot = TryReadSnapshot(quotation.SnapshotJson);
        if (snapshot is null)
        {
            return Result.Failure<PaymentIntentDto>(Error.Failure("quotation.snapshot_unreadable", "The quotation snapshot is unreadable."));
        }

        var now = clock.UtcNow;
        if (quotation.Status != QuotationStatus.Accepted)
        {
            return Result.Failure<PaymentIntentDto>(Error.Conflict("quotation.not_accepted", "Only an accepted quotation can be paid online."));
        }

        if (quotation.FinanceConfirmedAt is not null)
        {
            return Result.Failure<PaymentIntentDto>(Error.Conflict("quotation.finance_already_confirmed", "Finance was already confirmed for this quotation."));
        }

        if (now >= quotation.ExpiresAt)
        {
            return Result.Failure<PaymentIntentDto>(Error.Conflict("quotation.expired", "The quotation has expired."));
        }

        var existing = await dbContext.PaymentIntents
            .Where(p => p.QuotationId == quotation.Id
                && p.Kind == kind
                && (p.Status == PaymentIntentStatus.Pending
                    || p.Status == PaymentIntentStatus.Paid
                    || p.Status == PaymentIntentStatus.Disputed))
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (existing is not null)
        {
            if (existing.Status == PaymentIntentStatus.Pending)
            {
                if (existing.ExpiresAt > now)
                {
                    // Idempotent reuse: no second checkout for an active pending intent.
                    return Result.Success(ToDto(existing));
                }

                existing.ExpireIfDue(now);
                await dbContext.SaveChangesAsync(cancellationToken);
            }
            else
            {
                return Result.Failure<PaymentIntentDto>(Error.Conflict(
                    "payment.already_active",
                    $"A {existing.Status} payment already exists for this quotation and kind."));
            }
        }

        // Different kinds still share one quotation: a Pending Deposit and a Pending Full (or a
        // Pending Full and a Balance after the deposit is paid) could both be charged, so an
        // active intent of a conflicting kind blocks creating another. The only allowed pair is
        // a Paid Deposit followed by a Balance settlement.
        var conflictingKinds = kind switch
        {
            PaymentKind.Full => new[] { PaymentKind.Deposit, PaymentKind.Balance },
            PaymentKind.Deposit => new[] { PaymentKind.Full, PaymentKind.Balance },
            PaymentKind.Balance => new[] { PaymentKind.Full },
            _ => Array.Empty<PaymentKind>(),
        };
        if (conflictingKinds.Length > 0)
        {
            var conflicting = await dbContext.PaymentIntents.AsNoTracking()
                .Where(p => p.QuotationId == quotation.Id
                    && conflictingKinds.Contains(p.Kind)
                    && (p.Status == PaymentIntentStatus.Pending
                        || p.Status == PaymentIntentStatus.Paid
                        || p.Status == PaymentIntentStatus.Disputed))
                .OrderByDescending(p => p.CreatedAt)
                .FirstOrDefaultAsync(cancellationToken);
            if (conflicting is not null)
            {
                if (kind == PaymentKind.Full && conflicting.Kind == PaymentKind.Deposit && conflicting.Status == PaymentIntentStatus.Paid)
                {
                    return Result.Failure<PaymentIntentDto>(Error.Conflict(
                        "payment.deposit_already_paid",
                        "A Deposit was already paid; use kind 'Balance' to settle the remaining amount."));
                }

                return Result.Failure<PaymentIntentDto>(Error.Conflict(
                    "payment.conflicting_intent_active",
                    $"A {conflicting.Status} {conflicting.Kind} payment already exists for this quotation."));
            }
        }

        var settings = options.Value;
        var paidDepositTotal = await dbContext.PaymentIntents
            .Where(p => p.QuotationId == quotation.Id
                && p.Kind == PaymentKind.Deposit
                && p.Status == PaymentIntentStatus.Paid)
            .SumAsync(p => p.Amount, cancellationToken);

        if (kind == PaymentKind.Balance && paidDepositTotal <= 0m)
        {
            return Result.Failure<PaymentIntentDto>(Error.Conflict(
                "payment.deposit_required",
                "A Balance payment requires a paid Deposit for this quotation."));
        }

        if (kind == PaymentKind.Full && paidDepositTotal > 0m)
        {
            return Result.Failure<PaymentIntentDto>(Error.Conflict(
                "payment.deposit_already_paid",
                "A Deposit was already paid; use kind 'Balance' to settle the remaining amount."));
        }

        var amount = kind switch
        {
            PaymentKind.Full => decimal.Round(snapshot.Total, 2),
            PaymentKind.Balance => decimal.Round(snapshot.Total - paidDepositTotal, 2),
            _ => decimal.Round(snapshot.Total * settings.DepositPercent / 100m, 2, MidpointRounding.AwayFromZero),
        };

        if (kind == PaymentKind.Balance && amount <= 0m)
        {
            return Result.Failure<PaymentIntentDto>(Error.Conflict(
                "payment.nothing_to_settle",
                "The quotation has no remaining balance to settle."));
        }

        if (amount <= 0m || snapshot.Total <= 0m)
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.amount_invalid", "The payable amount must be positive."));
        }

        var currency = snapshot.Currency.Trim().ToUpperInvariant();
        if (currency.Length != 3 || !currency.All(char.IsLetter))
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.currency_invalid", "Quotation currency is invalid."));
        }

        var intentId = Guid.CreateVersion7();
        var request = new HostedCheckoutRequest(
            intentId,
            quotation.Id,
            quotation.Reference,
            amount,
            currency,
            kind.ToString());

        var session = await paymentMethod.CreateHostedCheckoutAsync(request, cancellationToken);
        if (session.IsFailure)
        {
            return Result.Failure<PaymentIntentDto>(session.Error);
        }

        var checkout = session.Value;
        if (string.IsNullOrWhiteSpace(checkout.ProviderPaymentId)
            || !IsSafeCheckoutUrl(checkout.CheckoutUrl)
            || checkout.ExpiresAt <= now)
        {
            return Result.Failure<PaymentIntentDto>(Error.Failure(
                "payment.provider_session_invalid",
                "The payment provider returned an invalid hosted checkout session."));
        }

        var expiresAt = checkout.ExpiresAt < quotation.ExpiresAt ? checkout.ExpiresAt : quotation.ExpiresAt;
        var intent = PaymentIntent.Create(
            intentId,
            quotation.Id,
            quotation.OwnerUserId,
            paymentMethod.Provider,
            checkout.ProviderPaymentId,
            kind,
            amount,
            currency,
            checkout.CheckoutUrl,
            expiresAt,
            now);

        dbContext.PaymentIntents.Add(intent);
        AddActivity(
            quotation.PurchaseRequestId,
            "PaymentInitiated",
            NormalizeActor(actor, "customer"),
            $"Hosted checkout {paymentMethod.Provider} intent {intent.Id} for {kind} {amount.ToString("0.00", CultureInfo.InvariantCulture)} {currency} ({quotation.Reference}).",
            now);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Lost a concurrent-create race on the active-intent unique indexes. Return the same
            // kind's pending winner idempotently; any other active intent is a hard conflict.
            logger.LogWarning(
                "Abandoning hosted checkout session {ProviderPaymentId} for {Provider} after a concurrent payment intent creation race on quotation {QuotationId}.",
                checkout.ProviderPaymentId,
                paymentMethod.Provider,
                quotation.Id);
            dbContext.ChangeTracker.Clear();
            var active = await dbContext.PaymentIntents.AsNoTracking()
                .Where(p => p.QuotationId == quotation.Id
                    && (p.Status == PaymentIntentStatus.Pending
                        || p.Status == PaymentIntentStatus.Paid
                        || p.Status == PaymentIntentStatus.Disputed))
                .OrderByDescending(p => p.CreatedAt)
                .ToListAsync(cancellationToken);
            var sameKind = active.FirstOrDefault(p => p.Kind == kind);
            if (sameKind is not null && sameKind.Status == PaymentIntentStatus.Pending)
            {
                return Result.Success(ToDto(sameKind));
            }

            if (sameKind is not null)
            {
                return Result.Failure<PaymentIntentDto>(Error.Conflict(
                    "payment.already_active",
                    $"A {sameKind.Status} payment already exists for this quotation and kind."));
            }

            var conflicting = active.FirstOrDefault(p => !(kind == PaymentKind.Balance && p.Kind == PaymentKind.Deposit && p.Status == PaymentIntentStatus.Paid));
            if (conflicting is not null)
            {
                return Result.Failure<PaymentIntentDto>(Error.Conflict(
                    "payment.conflicting_intent_active",
                    $"A {conflicting.Status} {conflicting.Kind} payment already exists for this quotation."));
            }

            throw;
        }

        return Result.Success(ToDto(intent));
    }

    public async Task<Result<PaymentIntentDto>> GetIntentAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default)
    {
        var intent = await dbContext.PaymentIntents.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (intent is null || (!isStaff && intent.OwnerUserId != actorUserId))
        {
            return Result.Failure<PaymentIntentDto>(Error.NotFound("payment.not_found", "The payment intent was not found."));
        }

        return Result.Success(ToDto(intent));
    }

    public async Task<Result<IReadOnlyList<PaymentIntentDto>>> ListMyIntentsAsync(Guid ownerUserId, CancellationToken cancellationToken = default)
    {
        var items = await dbContext.PaymentIntents
            .AsNoTracking()
            .Where(p => p.OwnerUserId == ownerUserId)
            .OrderByDescending(p => p.CreatedAt)
            .Take(200)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<PaymentIntentDto>>(items.Select(ToDto).ToList());
    }

    public async Task<Result<IReadOnlyList<PaymentIntentDto>>> ListIntentsAsync(CancellationToken cancellationToken = default)
    {
        var items = await dbContext.PaymentIntents
            .AsNoTracking()
            .OrderByDescending(p => p.CreatedAt)
            .Take(500)
            .ToListAsync(cancellationToken);

        return Result.Success<IReadOnlyList<PaymentIntentDto>>(items.Select(ToDto).ToList());
    }

    public async Task<Result<string>> ExportReconciliationCsvAsync(CancellationToken cancellationToken = default)
    {
        var rows = await (
                from payment in dbContext.PaymentIntents.AsNoTracking()
                join quotation in dbContext.Quotations.AsNoTracking() on payment.QuotationId equals quotation.Id
                join order in dbContext.Orders.AsNoTracking() on quotation.Id equals order.QuotationId into orders
                from order in orders.DefaultIfEmpty()
                orderby payment.CreatedAt descending
                select new
                {
                    payment,
                    QuotationReference = quotation.Reference,
                    OrderNumber = order != null ? order.OrderNumber : null,
                })
            .Take(5001)
            .ToListAsync(cancellationToken);

        var truncated = rows.Count > 5000;
        if (truncated)
        {
            rows.RemoveAt(rows.Count - 1);
        }

        var csv = new StringBuilder();
        csv.AppendLine("PaymentIntentId,QuotationReference,OrderNumber,Provider,ProviderPaymentId,Kind,Amount,Currency,Status,CreatedAt,ExpiresAt,PaidAt,RefundedAt,RefundReference,DisputedAt,DisputeNote");
        foreach (var row in rows)
        {
            var p = row.payment;
            csv.AppendLine(string.Join(',', [
                Csv(p.Id.ToString()),
                Csv(row.QuotationReference),
                Csv(row.OrderNumber ?? string.Empty),
                Csv(p.Provider),
                Csv(p.ProviderPaymentId),
                Csv(p.Kind.ToString()),
                Csv(p.Amount.ToString("0.00", CultureInfo.InvariantCulture)),
                Csv(p.Currency),
                Csv(p.Status.ToString()),
                Csv(p.CreatedAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)),
                Csv(p.ExpiresAt.UtcDateTime.ToString("u", CultureInfo.InvariantCulture)),
                Csv(p.PaidAt?.UtcDateTime.ToString("u", CultureInfo.InvariantCulture) ?? string.Empty),
                Csv(p.RefundedAt?.UtcDateTime.ToString("u", CultureInfo.InvariantCulture) ?? string.Empty),
                Csv(p.RefundReference ?? string.Empty),
                Csv(p.DisputedAt?.UtcDateTime.ToString("u", CultureInfo.InvariantCulture) ?? string.Empty),
                Csv(p.DisputeNote ?? string.Empty),
            ]));
        }

        if (truncated)
        {
            // Explicit marker so a truncated export is never mistaken for the complete ledger.
            csv.AppendLine("#TRUNCATED,export limited to the 5000 most recent payment intents");
        }

        return Result.Success(csv.ToString());
    }

    public async Task<Result<byte[]>> RenderInvoicePdfAsync(
        Guid id,
        Guid? actorUserId,
        bool isStaff,
        CancellationToken cancellationToken = default)
    {
        var intent = await dbContext.PaymentIntents.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (intent is null || (!isStaff && intent.OwnerUserId != actorUserId))
        {
            // Anti-IDOR: no existence leak for non-owners.
            return Result.Failure<byte[]>(Error.NotFound("payment.not_found", "The payment intent was not found."));
        }

        var quotation = await dbContext.Quotations.AsNoTracking()
            .FirstOrDefaultAsync(q => q.Id == intent.QuotationId, cancellationToken);
        var snapshot = quotation is null ? null : TryReadSnapshot(quotation.SnapshotJson);
        var now = clock.UtcNow;
        var lines = new List<string>
        {
            "VELORA - Payment Invoice",
            $"Invoice: INV-{intent.Id:N}".ToUpperInvariant(),
            $"Issued: {now.UtcDateTime.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture)} UTC",
            $"Status: {intent.Status}",
            $"Quotation: {(quotation?.Reference ?? intent.QuotationId.ToString())}",
            $"Provider: {intent.Provider}",
            $"Provider payment reference: {intent.ProviderPaymentId}",
            $"Kind: {intent.Kind}",
            $"Amount: {intent.Amount.ToString("0.00", CultureInfo.InvariantCulture)} {intent.Currency}",
            $"Created: {intent.CreatedAt.UtcDateTime.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture)} UTC",
            $"Paid at: {(intent.PaidAt is { } paid ? paid.UtcDateTime.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) + " UTC" : "-")}",
            $"Refunded at: {(intent.RefundedAt is { } refunded ? refunded.UtcDateTime.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture) + " UTC" : "-")}",
            $"Refund reference: {(string.IsNullOrWhiteSpace(intent.RefundReference) ? "-" : intent.RefundReference)}",
        };

        if (snapshot is not null)
        {
            lines.Add($"Vehicle: {snapshot.ModelYear} {snapshot.BrandName} {snapshot.ModelName} {snapshot.TrimName}".Trim());
            lines.Add($"Quotation total: {snapshot.Total.ToString("0.00", CultureInfo.InvariantCulture)} {snapshot.Currency}");
        }

        if (!string.IsNullOrWhiteSpace(quotation?.FinanceConfirmedBy))
        {
            lines.Add($"Finance confirmed by: {quotation.FinanceConfirmedBy}");
        }

        lines.Add("This document is a payment record generated from the immutable quotation snapshot; no card data is stored.");
        return Result.Success(SalesDocumentPdf.Render(lines));
    }

    public async Task<Result<PaymentIntentDto>> MarkRefundedAsync(
        Guid id,
        ManualPaymentActionInput input,
        string actor,
        CancellationToken cancellationToken = default)
    {
        if (input is null)
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.request_required", "Request body required."));
        }

        var intent = await dbContext.PaymentIntents.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (intent is null)
        {
            return Result.Failure<PaymentIntentDto>(Error.NotFound("payment.not_found", "The payment intent was not found."));
        }

        var now = clock.UtcNow;
        var wasRefunded = intent.Status == PaymentIntentStatus.Refunded;
        var result = intent.MarkRefunded(input.Reference ?? string.Empty, now);
        if (result.IsFailure)
        {
            return Result.Failure<PaymentIntentDto>(result.Error);
        }

        string? providerRefundReference = null;
        if (!wasRefunded
            && paymentMethod is IPaymentRefundGateway refundGateway
            && string.Equals(paymentMethod.Provider, intent.Provider, StringComparison.Ordinal))
        {
            // Full-refund-only in MVP-1: the provider refund is requested before the local state is
            // committed. If the provider call fails, no local change is saved. If the provider
            // succeeds but the local save fails, the idempotency key derived from the reference
            // makes a retry safe and the reconciliation CSV / webhook show the truth.
            var refundResult = await refundGateway.RefundAsync(
                intent.ProviderPaymentId,
                intent.Amount,
                intent.Currency,
                input.Reference ?? string.Empty,
                cancellationToken);
            if (refundResult.IsFailure)
            {
                return Result.Failure<PaymentIntentDto>(refundResult.Error);
            }

            providerRefundReference = refundResult.Value;
        }

        if (!wasRefunded)
        {
            var purchaseRequestId = await dbContext.Quotations.AsNoTracking()
                .Where(q => q.Id == intent.QuotationId)
                .Select(q => (Guid?)q.PurchaseRequestId)
                .FirstOrDefaultAsync(cancellationToken);
            if (purchaseRequestId is { } prId)
            {
                var providerNote = providerRefundReference is null ? string.Empty : $"; providerRefund={providerRefundReference}";
                AddActivity(
                    prId,
                    "PaymentRefunded",
                    NormalizeActor(actor, "finance"),
                    $"Refund recorded for {intent.Provider} payment {intent.ProviderPaymentId}; reference={Trim(input.Reference, PaymentIntent.MaxRefundReferenceLength)}{providerNote}; note={Trim(input.Note, PaymentIntent.MaxDisputeNoteLength)}.",
                    now);
            }
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            dbContext.ChangeTracker.Clear();
            return Result.Failure<PaymentIntentDto>(Error.Conflict(
                "payment.concurrent_update",
                "The payment intent changed concurrently; reload and retry."));
        }

        return Result.Success(ToDto(intent));
    }

    public async Task<Result<PaymentIntentDto>> MarkDisputedAsync(
        Guid id,
        ManualPaymentActionInput input,
        string actor,
        CancellationToken cancellationToken = default)
    {
        if (input is null)
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.request_required", "Request body required."));
        }

        var reference = Trim(input.Reference, PaymentIntent.MaxRefundReferenceLength);
        if (reference.Length == 0)
        {
            return Result.Failure<PaymentIntentDto>(Error.Validation("payment.dispute_reference_required", "A provider dispute reference is required."));
        }

        var intent = await dbContext.PaymentIntents.FirstOrDefaultAsync(p => p.Id == id, cancellationToken);
        if (intent is null)
        {
            return Result.Failure<PaymentIntentDto>(Error.NotFound("payment.not_found", "The payment intent was not found."));
        }

        var now = clock.UtcNow;
        var wasDisputed = intent.Status == PaymentIntentStatus.Disputed;
        var note = string.IsNullOrWhiteSpace(input.Note) ? reference : $"{reference}: {Trim(input.Note, PaymentIntent.MaxDisputeNoteLength - reference.Length - 2)}";
        var result = intent.MarkDisputed(note, now);
        if (result.IsFailure)
        {
            return Result.Failure<PaymentIntentDto>(result.Error);
        }

        if (!wasDisputed)
        {
            var purchaseRequestId = await dbContext.Quotations.AsNoTracking()
                .Where(q => q.Id == intent.QuotationId)
                .Select(q => (Guid?)q.PurchaseRequestId)
                .FirstOrDefaultAsync(cancellationToken);
            if (purchaseRequestId is { } prId)
            {
                AddActivity(
                    prId,
                    "PaymentDisputed",
                    NormalizeActor(actor, "finance"),
                    $"Dispute/chargeback recorded for {intent.Provider} payment {intent.ProviderPaymentId}; {note}.",
                    now);
            }
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            dbContext.ChangeTracker.Clear();
            return Result.Failure<PaymentIntentDto>(Error.Conflict(
                "payment.concurrent_update",
                "The payment intent changed concurrently; reload and retry."));
        }

        return Result.Success(ToDto(intent));
    }

    public async Task<Result<PaymentWebhookResult>> HandleWebhookAsync(
        string provider,
        string rawBody,
        string? signatureHeader,
        CancellationToken cancellationToken = default)
    {
        var normalizedProvider = (provider ?? string.Empty).Trim().ToLowerInvariant();
        if (!string.Equals(normalizedProvider, paymentMethod.Provider, StringComparison.Ordinal))
        {
            return Result.Failure<PaymentWebhookResult>(Error.NotFound("payment.provider_unknown", "No payment provider is registered for this route."));
        }

        var now = clock.UtcNow;
        if (!webhookVerifier.TryVerify(rawBody ?? string.Empty, signatureHeader, now, out var verificationError))
        {
            return Result.Failure<PaymentWebhookResult>(verificationError == "payment.webhook_not_configured"
                ? Error.Failure(verificationError, "Payment webhook verification is not configured.")
                : Error.Unauthorized(verificationError, "The webhook signature is missing, invalid or outside the replay window."));
        }

        PaymentWebhookEvent? webhook;
        try
        {
            webhook = paymentMethod is IPaymentWebhookEventParser parser
                ? parser.ParseWebhookEvent(rawBody ?? string.Empty)
                : JsonSerializer.Deserialize<PaymentWebhookEvent>(rawBody!, SerializerOptions);
        }
        catch (JsonException)
        {
            return Result.Failure<PaymentWebhookResult>(Error.Validation("payment.webhook_payload_invalid", "The webhook payload is not valid JSON."));
        }

        var eventId = Trim(webhook?.Id, PaymentWebhookReceipt.MaxEventIdLength);
        var eventType = Trim(webhook?.Type, PaymentWebhookReceipt.MaxEventTypeLength).ToLowerInvariant();
        var providerPaymentId = Trim(webhook?.ProviderPaymentId, PaymentIntent.MaxProviderPaymentIdLength);
        if (webhook is null || eventId.Length == 0 || eventType.Length == 0)
        {
            return Result.Failure<PaymentWebhookResult>(Error.Validation("payment.webhook_payload_invalid", "Webhook id and type are required."));
        }

        var supportedEvent = eventType is "payment.succeeded" or "payment.failed" or "payment.expired" or "payment.disputed" or "payment.refunded";
        if (!supportedEvent)
        {
            // Unsupported event types are acknowledged and receipted regardless of whether they
            // carry a provider payment id, so the provider never retries them forever.
            return await RecordIgnoredReceiptAsync(normalizedProvider, eventId, eventType, null, "IgnoredUnsupported", now, cancellationToken);
        }

        if (providerPaymentId.Length == 0)
        {
            return Result.Failure<PaymentWebhookResult>(Error.Validation("payment.webhook_payload_invalid", "Webhook providerPaymentId is required."));
        }

        var existingReceipt = await dbContext.PaymentWebhookReceipts.AsNoTracking()
            .FirstOrDefaultAsync(r => r.Provider == normalizedProvider && r.ProviderEventId == eventId, cancellationToken);
        if (existingReceipt is not null)
        {
            return Result.Success(new PaymentWebhookResult(eventId, "duplicate", existingReceipt.PaymentIntentId, null));
        }

        var intent = await dbContext.PaymentIntents.FirstOrDefaultAsync(
            p => p.Provider == normalizedProvider && p.ProviderPaymentId == providerPaymentId,
            cancellationToken);
        if (intent is null)
        {
            // Acknowledge and receipt events for an unknown payment instead of 404-ing forever:
            // the provider would otherwise retry the same event indefinitely.
            return await RecordIgnoredReceiptAsync(normalizedProvider, eventId, eventType, null, "IgnoredUnknownPayment", now, cancellationToken);
        }

        var amountError = ValidateWebhookAmount(webhook, intent, eventType);
        if (amountError is not null)
        {
            return Result.Failure<PaymentWebhookResult>(amountError);
        }

        var quotation = await dbContext.Quotations.FirstOrDefaultAsync(q => q.Id == intent.QuotationId, cancellationToken);
        if (quotation is null)
        {
            return Result.Failure<PaymentWebhookResult>(Error.Failure("payment.quotation_missing", "The quotation for this payment intent no longer exists."));
        }

        var previousStatus = intent.Status;
        var outcome = "Processed";
        var occurredAt = webhook.OccurredAt ?? now;

        switch (eventType)
        {
            case "payment.succeeded":
                {
                    var transition = intent.MarkPaid(providerPaymentId, occurredAt, now);
                    if (transition.IsFailure)
                    {
                        if (transition.Error.Code == "payment.transition_invalid")
                        {
                            // A provider capture on an already terminal local intent (Failed/Cancelled)
                            // is still real money: record the receipt and a manual-review activity so
                            // reconciliation sees it, instead of a 409 that makes the provider retry forever.
                            outcome = "IgnoredStateConflict";
                            logger.LogWarning(
                                "Ignoring payment.succeeded event {EventId} for intent {IntentId} in state {Status}: {Error}",
                                eventId, intent.Id, previousStatus, transition.Error.Code);
                            AddActivity(
                                quotation.PurchaseRequestId,
                                "PaymentSucceededConflict",
                                $"payment:{normalizedProvider}",
                                $"Provider reported payment {providerPaymentId} succeeded while the local intent was {previousStatus}; manual reconciliation required.",
                                now);
                            break;
                        }

                        return Result.Failure<PaymentWebhookResult>(transition.Error);
                    }

                    if (previousStatus is PaymentIntentStatus.Pending or PaymentIntentStatus.Expired)
                    {
                        await ApplyPaidOutcomeAsync(intent, quotation, occurredAt, now, cancellationToken);
                    }

                    break;
                }

            case "payment.failed":
                {
                    var wasPending = previousStatus == PaymentIntentStatus.Pending;
                    var transition = intent.MarkFailed(webhook.Reason, now);
                    if (transition.IsFailure)
                    {
                        outcome = "IgnoredStateConflict";
                        logger.LogWarning(
                            "Ignoring payment.failed event {EventId} for intent {IntentId} in state {Status}: {Error}",
                            eventId, intent.Id, previousStatus, transition.Error.Code);
                        break;
                    }

                    if (wasPending)
                    {
                        AddActivity(
                            quotation.PurchaseRequestId,
                            "PaymentFailed",
                            $"payment:{normalizedProvider}",
                            $"Hosted checkout payment {intent.ProviderPaymentId} failed ({Trim(webhook.Reason, 200)}).",
                            now);
                        AddOutbox(new PaymentFailed
                        {
                            OccurredAt = now,
                            PaymentIntentId = intent.Id,
                            QuotationId = intent.QuotationId,
                            Provider = intent.Provider,
                            Reason = Trim(webhook.Reason, PaymentIntent.MaxFailureReasonLength),
                        });
                    }

                    break;
                }

            case "payment.expired":
                {
                    var wasPending = previousStatus == PaymentIntentStatus.Pending;
                    var transition = intent.MarkExpired(now);
                    if (transition.IsFailure)
                    {
                        outcome = "IgnoredStateConflict";
                        break;
                    }

                    if (wasPending)
                    {
                        AddActivity(
                            quotation.PurchaseRequestId,
                            "PaymentExpired",
                            $"payment:{normalizedProvider}",
                            $"Hosted checkout payment {intent.ProviderPaymentId} expired.",
                            now);
                    }

                    break;
                }

            case "payment.disputed":
                {
                    var wasDisputed = previousStatus == PaymentIntentStatus.Disputed;
                    var transition = intent.MarkDisputed(webhook.Reason, now);
                    if (transition.IsFailure)
                    {
                        if (previousStatus == PaymentIntentStatus.Pending)
                        {
                            // Out-of-order: the chargeback notification arrived before payment.succeeded.
                            // Do not receipt it; a 409 lets the provider redeliver after the capture lands.
                            return Result.Failure<PaymentWebhookResult>(Error.Conflict(
                                "payment.webhook_not_ready",
                                "The payment intent is not in a state where this event can apply yet; retry after in-order events."));
                        }

                        outcome = "IgnoredStateConflict";
                        break;
                    }

                    if (!wasDisputed)
                    {
                        AddActivity(
                            quotation.PurchaseRequestId,
                            "PaymentDisputed",
                            $"payment:{normalizedProvider}",
                            $"Dispute/chargeback opened for {intent.ProviderPaymentId} ({Trim(webhook.Reason, 200)}).",
                            now);
                    }

                    break;
                }

            case "payment.refunded":
                {
                    var wasRefunded = previousStatus == PaymentIntentStatus.Refunded;
                    var transition = intent.MarkRefunded(webhook.RefundReference ?? eventId, now);
                    if (transition.IsFailure)
                    {
                        if (previousStatus == PaymentIntentStatus.Pending)
                        {
                            // Out-of-order refund before the capture: retryable, never receipted.
                            return Result.Failure<PaymentWebhookResult>(Error.Conflict(
                                "payment.webhook_not_ready",
                                "The payment intent is not in a state where this event can apply yet; retry after in-order events."));
                        }

                        outcome = "IgnoredStateConflict";
                        break;
                    }

                    if (!wasRefunded)
                    {
                        AddActivity(
                            quotation.PurchaseRequestId,
                            "PaymentRefunded",
                            $"payment:{normalizedProvider}",
                            $"Provider refund recorded for {intent.ProviderPaymentId}; reference={Trim(webhook.RefundReference ?? eventId, 200)}.",
                            now);
                    }

                    break;
                }

            default:
                outcome = "IgnoredUnsupported";
                break;
        }

        var receipt = PaymentWebhookReceipt.Create(
            Guid.CreateVersion7(),
            normalizedProvider,
            eventId,
            eventType,
            intent.Id,
            outcome,
            now);
        dbContext.PaymentWebhookReceipts.Add(receipt);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Another webhook, manual finance action or expiry sweep changed the intent/quotation
            // concurrently. Roll back (no receipt) and let the provider retry against fresh state.
            dbContext.ChangeTracker.Clear();
            return Result.Failure<PaymentWebhookResult>(Error.Conflict(
                "payment.concurrent_update",
                "The payment intent changed concurrently; retry the webhook."));
        }
        catch (DbUpdateException)
        {
            // Racing duplicate delivery won the unique (provider, provider_event_id) insert.
            dbContext.ChangeTracker.Clear();
            var duplicate = await dbContext.PaymentWebhookReceipts.AsNoTracking()
                .AnyAsync(r => r.Provider == normalizedProvider && r.ProviderEventId == eventId, cancellationToken);
            if (duplicate)
            {
                return Result.Success(new PaymentWebhookResult(eventId, "duplicate", intent.Id, null));
            }

            throw;
        }

        return Result.Success(new PaymentWebhookResult(eventId, outcome, intent.Id, intent.Status.ToString()));
    }

    private async Task<Result<PaymentWebhookResult>> RecordIgnoredReceiptAsync(
        string provider,
        string eventId,
        string eventType,
        Guid? intentId,
        string outcome,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        dbContext.PaymentWebhookReceipts.Add(PaymentWebhookReceipt.Create(
            Guid.CreateVersion7(),
            provider,
            eventId,
            eventType,
            intentId,
            outcome,
            now));
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            dbContext.ChangeTracker.Clear();
            var duplicate = await dbContext.PaymentWebhookReceipts.AsNoTracking()
                .AnyAsync(r => r.Provider == provider && r.ProviderEventId == eventId, cancellationToken);
            if (duplicate)
            {
                return Result.Success(new PaymentWebhookResult(eventId, "duplicate", intentId, null));
            }

            throw;
        }

        return Result.Success(new PaymentWebhookResult(eventId, outcome, intentId, null));
    }

    private async Task ApplyPaidOutcomeAsync(
        PaymentIntent intent,
        Quotation quotation,
        DateTimeOffset paidAt,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var snapshot = TryReadSnapshot(quotation.SnapshotJson);
        var providerActor = $"payment:{intent.Provider}";
        var amountText = intent.Amount.ToString("0.00", CultureInfo.InvariantCulture);
        var settlesFinance = intent.Kind is PaymentKind.Full or PaymentKind.Balance;

        if (settlesFinance && snapshot is not null)
        {
            var expectedAmount = decimal.Round(snapshot.Total, 2);
            if (intent.Kind == PaymentKind.Balance)
            {
                var paidDeposit = await dbContext.PaymentIntents
                    .Where(p => p.QuotationId == quotation.Id
                        && p.Kind == PaymentKind.Deposit
                        && p.Status == PaymentIntentStatus.Paid)
                    .SumAsync(p => p.Amount, cancellationToken);
                expectedAmount = decimal.Round(snapshot.Total - paidDeposit, 2);
            }

            var snapshotCurrency = snapshot.Currency.Trim().ToUpperInvariant();
            if (intent.Amount == expectedAmount
                && string.Equals(intent.Currency, snapshotCurrency, StringComparison.Ordinal))
            {
                if (quotation.FinanceConfirmedAt is null)
                {
                    var confirmation = quotation.ConfirmFinanceByPayment(
                        intent.Provider,
                        intent.ProviderPaymentId,
                        intent.Amount,
                        intent.Currency,
                        paidAt,
                        now);
                    if (confirmation.IsSuccess)
                    {
                        AddActivity(
                            quotation.PurchaseRequestId,
                            "FinanceConfirmed",
                            providerActor,
                            $"Online payment {intent.ProviderPaymentId} confirmed {amountText} {intent.Currency} for quotation {quotation.Reference}; sha256={quotation.ContentSha256}",
                            now);
                        AddOutbox(new FinanceConfirmed
                        {
                            OccurredAt = now,
                            QuotationId = quotation.Id,
                            PurchaseRequestId = quotation.PurchaseRequestId,
                            Reference = quotation.Reference,
                            ContentSha256 = quotation.ContentSha256,
                            Amount = intent.Amount,
                            Currency = intent.Currency,
                        });
                    }
                    else
                    {
                        AddActivity(
                            quotation.PurchaseRequestId,
                            "PaymentPaid",
                            providerActor,
                            $"Online payment {intent.ProviderPaymentId} captured ({amountText} {intent.Currency}) but finance confirmation failed ({confirmation.Error.Code}); manual review required.",
                            now);
                    }
                }
                else
                {
                    AddActivity(
                        quotation.PurchaseRequestId,
                        "PaymentPaid",
                        providerActor,
                        $"Online payment {intent.ProviderPaymentId} captured ({amountText} {intent.Currency}) after finance was already confirmed; manual reconciliation required.",
                        now);
                }
            }
            else
            {
                AddActivity(
                    quotation.PurchaseRequestId,
                    "PaymentPaid",
                    providerActor,
                    $"Online payment {intent.ProviderPaymentId} captured ({amountText} {intent.Currency}) does not match the expected {intent.Kind} amount ({expectedAmount.ToString("0.00", CultureInfo.InvariantCulture)} {snapshotCurrency}); no automatic finance confirmation, manual review required.",
                    now);
            }
        }
        else
        {
            AddActivity(
                quotation.PurchaseRequestId,
                "PaymentPaid",
                providerActor,
                $"Hosted checkout {intent.Kind} payment {intent.ProviderPaymentId} confirmed ({amountText} {intent.Currency}) for quotation {quotation.Reference}.",
                now);
        }

        AddOutbox(new PaymentPaid
        {
            OccurredAt = now,
            PaymentIntentId = intent.Id,
            QuotationId = intent.QuotationId,
            PurchaseRequestId = quotation.PurchaseRequestId,
            Provider = intent.Provider,
            ProviderPaymentId = intent.ProviderPaymentId,
            Kind = intent.Kind.ToString(),
            Amount = intent.Amount,
            Currency = intent.Currency,
        });
    }

    private static Error? ValidateWebhookAmount(PaymentWebhookEvent webhook, PaymentIntent intent, string eventType)
    {
        // MVP-1 supports full refunds only: a refund event must state the full amount/currency so
        // a partial refund can never be silently treated as a full refund.
        var requiresAmount = eventType is "payment.succeeded" or "payment.refunded";
        if (webhook.Amount is null || webhook.Currency is null)
        {
            return requiresAmount
                ? Error.Validation("payment.webhook_amount_invalid", "Webhook amount and currency are required for this payment event.")
                : null;
        }

        if (webhook.Amount.Value != intent.Amount)
        {
            return Error.Validation("payment.webhook_amount_mismatch", "Webhook amount does not match the payment intent.");
        }

        var currency = (webhook.Currency ?? string.Empty).Trim().ToUpperInvariant();
        if (!string.Equals(currency, intent.Currency, StringComparison.Ordinal))
        {
            return Error.Validation("payment.webhook_currency_mismatch", "Webhook currency does not match the payment intent.");
        }

        return null;
    }

    private void AddActivity(Guid purchaseRequestId, string type, string actor, string summary, DateTimeOffset now)
    {
        dbContext.CrmActivities.Add(CrmActivity.Create(
            Guid.CreateVersion7(),
            purchaseRequestId,
            type,
            Trim(actor, 200),
            summary.Length > 2000 ? summary[..2000] : summary,
            now));
    }

    private void AddOutbox<TEvent>(TEvent integrationEvent)
        where TEvent : IntegrationEvent
    {
        dbContext.OutboxMessages.Add(new OutboxMessage
        {
            Id = integrationEvent.EventId,
            Module = "commerce",
            Type = integrationEvent.EventName,
            Payload = OutboxJson.Serialize(integrationEvent),
            OccurredAt = integrationEvent.OccurredAt,
            CorrelationId = integrationEvent.CorrelationId,
            CausationId = integrationEvent.CausationId,
        });
    }

    private static bool TryParseKind(string? value, out PaymentKind kind)
    {
        // Explicit switch instead of Enum.TryParse: the latter accepts numeric strings and
        // comma-combinations like "Deposit, Full" that collapse to a defined enum value.
        switch ((value ?? string.Empty).Trim().ToLowerInvariant())
        {
            case "":
            case "full":
                kind = PaymentKind.Full;
                return true;
            case "deposit":
                kind = PaymentKind.Deposit;
                return true;
            case "balance":
                kind = PaymentKind.Balance;
                return true;
            default:
                kind = default;
                return false;
        }
    }

    private static QuotationSnapshot? TryReadSnapshot(string? json)
    {
        try
        {
            return string.IsNullOrWhiteSpace(json) ? null : JsonSerializer.Deserialize<QuotationSnapshot>(json, SerializerOptions);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static bool IsSafeCheckoutUrl(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > PaymentIntent.MaxCheckoutUrlLength)
        {
            return false;
        }

        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri))
        {
            return false;
        }

        return (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp)
            && string.IsNullOrEmpty(uri.UserInfo)
            && !string.IsNullOrWhiteSpace(uri.Host);
    }

    private static string NormalizeActor(string? actor, string fallback)
    {
        var clean = Trim(actor, 200);
        return clean.Length == 0 ? fallback : clean;
    }

    private static string Trim(string? value, int maxLength)
    {
        var clean = (value ?? string.Empty).Trim();
        return clean.Length > maxLength ? clean[..maxLength] : clean;
    }

    private static string Csv(string value)
    {
        // Spreadsheet formula injection protection (including leading whitespace/control chars
        // that spreadsheets trim before evaluating a formula); then RFC4180 quoting.
        var trimmed = value.TrimStart();
        var dangerous = (value.Length > 0 && value[0] is '=' or '+' or '-' or '@' or '\t' or '\r' or '\n')
            || (trimmed.Length > 0 && trimmed[0] is '=' or '+' or '-' or '@');
        var safe = dangerous ? "'" + value : value;
        if (safe.Contains('"') || safe.Contains(',') || safe.Contains('\n') || safe.Contains('\r'))
        {
            return '"' + safe.Replace("\"", "\"\"") + '"';
        }

        return safe;
    }

    private static PaymentIntentDto ToDto(PaymentIntent x) => new(
        x.Id,
        x.QuotationId,
        x.OwnerUserId,
        x.Provider,
        x.ProviderPaymentId,
        x.Kind.ToString(),
        x.Amount,
        x.Currency,
        x.Status.ToString(),
        x.CheckoutUrl,
        x.ExpiresAt,
        x.CreatedAt,
        x.UpdatedAt,
        x.PaidAt,
        x.FailureReason,
        x.RefundedAt,
        x.RefundReference,
        x.DisputedAt,
        x.DisputeNote);
}
