using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Payments;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Sandbox-ready hosted-checkout adapter for the Stripe Checkout Sessions API (ADR-007 candidate
/// adapter; the provider contract is not signed yet, so Production still requires an explicit
/// provider decision + secrets). It never handles card data: checkout is hosted by the provider.
/// Implements the refund API (<c>/v1/refunds</c>) and normalizes provider webhook payloads.
/// The webhook signature scheme (<c>t=...,v1=...</c> over <c>{timestamp}.{rawBody}</c>) is
/// verified by <see cref="HmacPaymentWebhookVerifier"/> using the configured webhook secret.
/// </summary>
public sealed class StripeCheckoutPaymentMethod(
    PaymentsOptions options,
    IClock clock,
    HttpClient httpClient) : IPaymentMethod, IPaymentRefundGateway, IPaymentWebhookEventParser
{
    public const string ProviderKey = PaymentsOptions.StripeProvider;
    public const string SignatureHeaderName = "Stripe-Signature";

    private const string ApiVersion = "2024-06-20";

    private static readonly HashSet<string> ZeroDecimalCurrencies = new(StringComparer.OrdinalIgnoreCase)
    {
        "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf",
    };

    public string Provider => ProviderKey;

    public async Task<Result<HostedCheckoutSession>> CreateHostedCheckoutAsync(
        HostedCheckoutRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Amount <= 0m)
        {
            return Result.Failure<HostedCheckoutSession>(
                Error.Validation("payment.amount_invalid", "Payment amount must be positive."));
        }

        if (!TryToMinorUnits(request.Amount, request.Currency, out var minorUnits) || minorUnits <= 0)
        {
            return Result.Failure<HostedCheckoutSession>(
                Error.Validation("payment.amount_invalid", "Payment amount cannot be represented in the currency's minor units."));
        }

        var baseUrl = options.StripeBaseUrl.TrimEnd('/');
        var returnBase = options.CheckoutReturnBaseUrl.TrimEnd('/');
        var successUrl = $"{returnBase}/payments/{request.PaymentIntentId:D}?status=success&session_id={{CHECKOUT_SESSION_ID}}";
        var cancelUrl = $"{returnBase}/payments/{request.PaymentIntentId:D}?status=cancelled";

        var fields = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["mode"] = "payment",
            ["success_url"] = successUrl,
            ["cancel_url"] = cancelUrl,
            ["client_reference_id"] = request.Reference,
            ["metadata[payment_intent_id]"] = request.PaymentIntentId.ToString("D"),
            ["metadata[quotation_id]"] = request.QuotationId.ToString("D"),
            ["metadata[kind]"] = request.Kind,
            ["line_items[0][quantity]"] = "1",
            ["line_items[0][price_data][currency]"] = request.Currency.Trim().ToLowerInvariant(),
            ["line_items[0][price_data][unit_amount]"] = minorUnits.ToString(CultureInfo.InvariantCulture),
            ["line_items[0][price_data][product_data][name]"] = $"VELORA {request.Kind} payment {request.Reference}",
        };

        using var httpRequest = CreateRequest(HttpMethod.Post, $"{baseUrl}/v1/checkout/sessions", fields);
        httpRequest.Headers.TryAddWithoutValidation("Idempotency-Key", $"intent-{request.PaymentIntentId:N}");

        var response = await SendAsync(httpRequest, cancellationToken);
        if (response is null)
        {
            return Result.Failure<HostedCheckoutSession>(
                Error.Failure("payment.provider_unavailable", "The payment provider did not return a valid checkout session."));
        }

        try
        {
            using var document = JsonDocument.Parse(response.Value.Body);
            var root = document.RootElement;
            var providerPaymentId = GetString(root, "id");
            var checkoutUrl = GetString(root, "url");
            if (string.IsNullOrWhiteSpace(providerPaymentId)
                || providerPaymentId.Length > 255
                || !Uri.TryCreate(checkoutUrl, UriKind.Absolute, out var checkoutUri)
                || (checkoutUri.Scheme != Uri.UriSchemeHttps && checkoutUri.Scheme != Uri.UriSchemeHttp))
            {
                return Result.Failure<HostedCheckoutSession>(
                    Error.Failure("payment.provider_unavailable", "The payment provider returned an invalid checkout session."));
            }

            var expiresAt = root.TryGetProperty("expires_at", out var expires)
                && expires.TryGetInt64(out var expiresUnix)
                && TryFromUnixTimeSeconds(expiresUnix, out var parsedExpiresAt)
                ? parsedExpiresAt
                : clock.UtcNow.AddMinutes(options.CheckoutExpiryMinutes);

            return Result.Success(new HostedCheckoutSession(providerPaymentId, checkoutUrl, expiresAt));
        }
        catch (Exception ex) when (ex is JsonException or ArgumentOutOfRangeException)
        {
            return Result.Failure<HostedCheckoutSession>(
                Error.Failure("payment.provider_unavailable", "The payment provider returned an unreadable checkout session."));
        }
    }

    public async Task<Result<string>> RefundAsync(
        string providerPaymentId,
        decimal amount,
        string currency,
        string reference,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(providerPaymentId) || amount <= 0m)
        {
            return Result.Failure<string>(Error.Validation("payment.refund_invalid", "A provider payment id and positive amount are required."));
        }

        if (!TryToMinorUnits(amount, currency, out var minorUnits) || minorUnits <= 0)
        {
            return Result.Failure<string>(Error.Validation("payment.refund_invalid", "Refund amount cannot be represented in minor units."));
        }

        var baseUrl = options.StripeBaseUrl.TrimEnd('/');
        var sessionUrl = $"{baseUrl}/v1/checkout/sessions/{Uri.EscapeDataString(providerPaymentId)}";

        using var sessionRequest = CreateRequest(HttpMethod.Get, sessionUrl, null);
        var sessionResponse = await SendAsync(sessionRequest, cancellationToken);
        if (sessionResponse is null)
        {
            return Result.Failure<string>(Error.Failure("payment.provider_unavailable", "The payment provider did not return the checkout session."));
        }

        string? paymentIntentId;
        try
        {
            using var sessionDocument = JsonDocument.Parse(sessionResponse.Value.Body);
            paymentIntentId = GetString(sessionDocument.RootElement, "payment_intent");
        }
        catch (JsonException)
        {
            return Result.Failure<string>(Error.Failure("payment.provider_unavailable", "The payment provider returned an unreadable checkout session."));
        }

        if (string.IsNullOrWhiteSpace(paymentIntentId))
        {
            return Result.Failure<string>(
                Error.Failure("payment.refund_not_available", "The checkout session has no captured payment to refund."));
        }

        var referenceValue = string.IsNullOrWhiteSpace(reference) ? "manual" : reference.Trim();
        if (referenceValue.Length > 200) referenceValue = referenceValue[..200];
        var fields = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["payment_intent"] = paymentIntentId,
            ["amount"] = minorUnits.ToString(CultureInfo.InvariantCulture),
            ["metadata[reference]"] = referenceValue,
        };

        using var refundRequest = CreateRequest(HttpMethod.Post, $"{baseUrl}/v1/refunds", fields);
        var idempotencyHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{providerPaymentId}|{referenceValue}"))).ToLowerInvariant();
        refundRequest.Headers.TryAddWithoutValidation("Idempotency-Key", $"refund-{idempotencyHash[..40]}");

        var refundResponse = await SendAsync(refundRequest, cancellationToken);
        if (refundResponse is null)
        {
            return Result.Failure<string>(Error.Failure("payment.provider_unavailable", "The payment provider did not accept the refund."));
        }

        try
        {
            using var refundDocument = JsonDocument.Parse(refundResponse.Value.Body);
            var root = refundDocument.RootElement;
            var refundId = GetString(root, "id");
            var status = GetString(root, "status");
            if (string.IsNullOrWhiteSpace(refundId) || string.Equals(status, "failed", StringComparison.OrdinalIgnoreCase))
            {
                return Result.Failure<string>(Error.Failure("payment.refund_failed", "The payment provider rejected the refund."));
            }

            return Result.Success(refundId);
        }
        catch (JsonException)
        {
            return Result.Failure<string>(Error.Failure("payment.provider_unavailable", "The payment provider returned an unreadable refund response."));
        }
    }

    public PaymentWebhookEvent? ParseWebhookEvent(string rawBody)
    {
        using var document = JsonDocument.Parse(rawBody);
        var root = document.RootElement;
        if (root.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        var eventId = GetString(root, "id");
        var providerType = GetString(root, "type");
        DateTimeOffset? occurredAt =
            root.TryGetProperty("created", out var createdElement)
            && createdElement.TryGetInt64(out var createdUnix)
            && TryFromUnixTimeSeconds(createdUnix, out var createdTime)
                ? createdTime
                : null;
        if (occurredAt is { } parsedCreatedTime && parsedCreatedTime > clock.UtcNow)
        {
            occurredAt = clock.UtcNow;
        }

        if (!root.TryGetProperty("data", out var data)
            || data.ValueKind != JsonValueKind.Object
            || !data.TryGetProperty("object", out var obj)
            || obj.ValueKind != JsonValueKind.Object)
        {
            return new PaymentWebhookEvent(eventId, providerType, null, null, null, occurredAt);
        }

        var objectId = GetString(obj, "id");
        var eventType = providerType switch
        {
            "checkout.session.completed" or "checkout.session.async_payment_succeeded" =>
                string.Equals(GetString(obj, "payment_status"), "paid", StringComparison.OrdinalIgnoreCase)
                    ? "payment.succeeded"
                    : $"ignored.{providerType}",
            "checkout.session.async_payment_failed" => "payment.failed",
            "checkout.session.expired" => "payment.expired",
            _ => $"ignored.{providerType ?? "unknown"}",
        };

        decimal? amount = null;
        string? currency = null;
        if (obj.TryGetProperty("amount_total", out var amountTotal)
            && amountTotal.TryGetInt64(out var minor)
            && minor >= 0
            && GetString(obj, "currency") is { Length: > 0 } rawCurrency)
        {
            var multiplier = ZeroDecimalCurrencies.Contains(rawCurrency) ? 1m : 100m;
            amount = minor / multiplier;
            currency = rawCurrency.Trim().ToUpperInvariant();
        }

        string? reason = null;
        if (eventType == "payment.failed")
        {
            reason = GetString(obj, "last_payment_error");
        }

        return new PaymentWebhookEvent(
            eventId,
            eventType,
            objectId,
            amount,
            currency,
            occurredAt,
            reason);
    }

    private HttpRequestMessage CreateRequest(HttpMethod method, string url, IReadOnlyDictionary<string, string>? fields)
    {
        var request = new HttpRequestMessage(method, url);
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", options.StripeSecretKey);
        request.Headers.TryAddWithoutValidation("Stripe-Version", ApiVersion);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        if (fields is not null)
        {
            request.Content = new FormUrlEncodedContent(fields);
        }

        return request;
    }

    private async Task<(int Status, string Body)?> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        try
        {
            using var response = await httpClient.SendAsync(request, HttpCompletionOption.ResponseContentRead, cancellationToken);
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            if (!response.IsSuccessStatusCode) return null;
            return ((int)response.StatusCode, body);
        }
        catch (HttpRequestException)
        {
            return null;
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    private static bool TryToMinorUnits(decimal amount, string? currency, out long minorUnits)
    {
        minorUnits = 0;
        if (amount <= 0m || string.IsNullOrWhiteSpace(currency)) return false;
        var multiplier = ZeroDecimalCurrencies.Contains(currency.Trim()) ? 1m : 100m;
        var scaled = amount * multiplier;
        if (scaled != decimal.Truncate(scaled) || scaled > long.MaxValue) return false;
        minorUnits = decimal.ToInt64(scaled);
        return true;
    }

    private static bool TryFromUnixTimeSeconds(long value, out DateTimeOffset timestamp)
    {
        try
        {
            timestamp = DateTimeOffset.FromUnixTimeSeconds(value);
            return true;
        }
        catch (ArgumentOutOfRangeException)
        {
            timestamp = default;
            return false;
        }
    }

    private static string? GetString(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
