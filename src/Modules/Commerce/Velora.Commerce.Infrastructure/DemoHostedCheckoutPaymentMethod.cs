using System.Security.Cryptography;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Payments;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Non-production hosted-checkout adapter. It produces an opaque provider payment id and a
/// deterministic checkout URL on the configured base origin, never collects card data, and is
/// refused in Production by <see cref="PaymentsOptions.EnsureValid"/>.
/// </summary>
public sealed class DemoHostedCheckoutPaymentMethod(PaymentsOptions options, IClock clock) : IPaymentMethod
{
    public const string ProviderKey = PaymentsOptions.DemoProvider;

    public string Provider => ProviderKey;

    public Task<Result<HostedCheckoutSession>> CreateHostedCheckoutAsync(
        HostedCheckoutRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.Amount <= 0m)
        {
            return Task.FromResult(Result.Failure<HostedCheckoutSession>(
                Error.Validation("payment.amount_invalid", "Payment amount must be positive.")));
        }

        var providerPaymentId = "demo_chk_" + Convert.ToHexString(RandomNumberGenerator.GetBytes(12)).ToLowerInvariant();
        var baseUrl = options.DemoCheckoutBaseUrl.TrimEnd('/');
        var checkoutUrl = $"{baseUrl}/checkout/{providerPaymentId}";
        var expiresAt = clock.UtcNow.AddMinutes(options.CheckoutExpiryMinutes);
        return Task.FromResult(Result.Success(new HostedCheckoutSession(providerPaymentId, checkoutUrl, expiresAt)));
    }
}
