namespace Velora.Commerce.Infrastructure;

/// <summary>
/// MVP-1 payment configuration. The provider key selects the registered
/// <c>IPaymentMethod</c> adapter; <c>demo-hosted</c> is a non-production placeholder that
/// refuses to run in Production so a real PSP adapter (after ADR-007 evaluation) is required.
/// The webhook secret is never committed for real providers (env/secret manager only).
/// </summary>
public sealed class PaymentsOptions
{
    public const string SectionName = "Payments";
    public const string DemoProvider = "demo-hosted";
    public const string StripeProvider = "stripe";
    public const string StripeHttpClientName = "payments-stripe";

    public string Provider { get; set; } = DemoProvider;

    public string WebhookSecret { get; set; } = string.Empty;

    public decimal DepositPercent { get; set; } = 10m;

    public int WebhookToleranceSeconds { get; set; } = 300;

    public int CheckoutExpiryMinutes { get; set; } = 30;

    public string DemoCheckoutBaseUrl { get; set; } = "https://checkout.demo.velora.invalid";

    // Stripe Checkout adapter settings (sandbox-ready; secret values only from env/secret manager).
    public string StripeBaseUrl { get; set; } = "https://api.stripe.com";

    public string StripeSecretKey { get; set; } = string.Empty;

    public string CheckoutReturnBaseUrl { get; set; } = "https://www.velora.example";

    public string NormalizedProvider => (Provider ?? string.Empty).Trim().ToLowerInvariant();

    public void EnsureValid(bool isProduction)
    {
        if (NormalizedProvider.Length == 0)
        {
            throw new InvalidOperationException("Payments:Provider is required.");
        }

        if (DepositPercent <= 0m || DepositPercent > 100m)
        {
            throw new InvalidOperationException("Payments:DepositPercent must be greater than 0 and at most 100.");
        }

        if (CheckoutExpiryMinutes is < 1 or > 1440)
        {
            throw new InvalidOperationException("Payments:CheckoutExpiryMinutes must be between 1 and 1440.");
        }

        if (WebhookToleranceSeconds is < 30 or > 3600)
        {
            throw new InvalidOperationException("Payments:WebhookToleranceSeconds must be between 30 and 3600.");
        }

        if (NormalizedProvider == DemoProvider)
        {
            if (isProduction)
            {
                throw new InvalidOperationException(
                    "Payments:Provider=demo-hosted is not allowed in Production. Configure a real IPaymentMethod adapter and its webhook secret.");
            }

            if (!Uri.TryCreate(DemoCheckoutBaseUrl, UriKind.Absolute, out var uri)
                || (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp)
                || !string.IsNullOrEmpty(uri.UserInfo))
            {
                throw new InvalidOperationException("Payments:DemoCheckoutBaseUrl must be an absolute HTTP(S) URL without credentials.");
            }
        }

        if (string.IsNullOrWhiteSpace(WebhookSecret) || WebhookSecret.Length < 16)
        {
            throw new InvalidOperationException("Payments:WebhookSecret must be configured with at least 16 characters.");
        }

        if (NormalizedProvider == StripeProvider)
        {
            if (string.IsNullOrWhiteSpace(StripeSecretKey))
            {
                throw new InvalidOperationException("Payments:StripeSecretKey must be configured from the secret manager for the stripe provider.");
            }

            EnsureHttpUrl(StripeBaseUrl, "Payments:StripeBaseUrl", allowHttp: !isProduction);
            EnsureHttpUrl(CheckoutReturnBaseUrl, "Payments:CheckoutReturnBaseUrl", allowHttp: !isProduction);
        }
    }

    private static void EnsureHttpUrl(string value, string name, bool allowHttp)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri)
            || !string.IsNullOrEmpty(uri.UserInfo)
            || (uri.Scheme != Uri.UriSchemeHttps && !(allowHttp && uri.Scheme == Uri.UriSchemeHttp)))
        {
            throw new InvalidOperationException($"{name} must be an absolute {(allowHttp ? "HTTP(S)" : "HTTPS")} URL without credentials.");
        }
    }
}
