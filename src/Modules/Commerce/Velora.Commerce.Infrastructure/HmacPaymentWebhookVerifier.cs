using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Velora.Commerce.Application.Payments;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Verifies provider webhooks in the <c>t=&lt;unix&gt;,v1=&lt;hex&gt;</c> header format:
/// HMAC-SHA256 over <c>{timestamp}.{rawBody}</c> with constant-time comparison and a replay
/// window. The raw request body must be passed untouched (no re-serialization).
/// </summary>
public sealed class HmacPaymentWebhookVerifier(IOptions<PaymentsOptions> options) : IPaymentWebhookVerifier
{
    public const string SignatureHeaderName = "X-Velora-Signature";

    private const int MaxHeaderLength = 512;
    private const int MaxBodyLength = 64 * 1024;

    public bool TryVerify(string rawBody, string? signatureHeader, DateTimeOffset now, out string errorCode)
    {
        errorCode = string.Empty;
        var settings = options.Value;
        if (string.IsNullOrWhiteSpace(settings.WebhookSecret) || settings.WebhookSecret.Length < 16)
        {
            errorCode = "payment.webhook_not_configured";
            return false;
        }

        if (string.IsNullOrEmpty(rawBody) || rawBody.Length > MaxBodyLength)
        {
            errorCode = "payment.webhook_payload_invalid";
            return false;
        }

        if (string.IsNullOrWhiteSpace(signatureHeader) || signatureHeader.Length > MaxHeaderLength)
        {
            errorCode = "payment.webhook_signature_missing";
            return false;
        }

        long? timestamp = null;
        var signatures = new List<string>(2);
        foreach (var part in signatureHeader.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
        {
            var separator = part.IndexOf('=');
            if (separator <= 0 || separator == part.Length - 1)
            {
                errorCode = "payment.webhook_signature_malformed";
                return false;
            }

            var key = part[..separator];
            var value = part[(separator + 1)..];
            if (key == "t")
            {
                if (!long.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out var parsed))
                {
                    errorCode = "payment.webhook_signature_malformed";
                    return false;
                }

                timestamp = parsed;
            }
            else if (key == "v1")
            {
                signatures.Add(value);
            }
        }

        if (timestamp is null || signatures.Count == 0)
        {
            errorCode = "payment.webhook_signature_malformed";
            return false;
        }

        var nowSeconds = now.ToUnixTimeSeconds();
        var tolerance = Math.Abs(settings.WebhookToleranceSeconds);
        if (Math.Abs(nowSeconds - timestamp.Value) > tolerance)
        {
            errorCode = "payment.webhook_signature_expired";
            return false;
        }

        var signedPayload = $"{timestamp.Value.ToString(CultureInfo.InvariantCulture)}.{rawBody}";
        var expected = HMACSHA256.HashData(
            Encoding.UTF8.GetBytes(settings.WebhookSecret),
            Encoding.UTF8.GetBytes(signedPayload));

        foreach (var signature in signatures)
        {
            if (!TryDecodeHex(signature, out var provided) || provided.Length != expected.Length)
            {
                continue;
            }

            if (CryptographicOperations.FixedTimeEquals(provided, expected))
            {
                return true;
            }
        }

        errorCode = "payment.webhook_signature_invalid";
        return false;
    }

    private static bool TryDecodeHex(string value, out byte[] bytes)
    {
        bytes = [];
        if (value.Length == 0 || value.Length % 2 != 0 || value.Length > 256)
        {
            return false;
        }

        try
        {
            bytes = Convert.FromHexString(value);
            return true;
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
