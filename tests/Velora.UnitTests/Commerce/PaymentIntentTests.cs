using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using Velora.Commerce.Domain.Payments;
using Velora.Commerce.Infrastructure;
using Xunit;

namespace Velora.UnitTests.Commerce;

public sealed class PaymentIntentTests
{
    private static readonly DateTimeOffset Now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    private static PaymentIntent Create(PaymentKind kind = PaymentKind.Full, decimal amount = 126_000m) =>
        PaymentIntent.Create(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            " Demo-Hosted ",
            "demo_chk_1",
            kind,
            amount,
            "usd",
            "https://checkout.demo.velora.invalid/checkout/demo_chk_1",
            Now.AddMinutes(30),
            Now);

    [Fact]
    public void Create_NormalizesAndStartsPending()
    {
        var intent = Create();
        Assert.Equal("demo-hosted", intent.Provider);
        Assert.Equal("USD", intent.Currency);
        Assert.Equal(PaymentIntentStatus.Pending, intent.Status);
        Assert.Equal(Now, intent.CreatedAt);
        Assert.Equal(Now, intent.UpdatedAt);
    }

    [Fact]
    public void MarkPaid_FromPending_SetsPaidAtAndIsIdempotent()
    {
        var intent = Create();
        Assert.True(intent.MarkPaid("demo_chk_1", Now.AddMinutes(1), Now.AddMinutes(2)).IsSuccess);
        Assert.Equal(PaymentIntentStatus.Paid, intent.Status);
        Assert.Equal(Now.AddMinutes(1), intent.PaidAt);
        Assert.True(intent.MarkPaid("demo_chk_1", Now.AddMinutes(1), Now.AddMinutes(3)).IsSuccess);
        Assert.Equal(PaymentIntentStatus.Paid, intent.Status);
    }

    [Fact]
    public void MarkPaid_RejectsProviderMismatch()
    {
        var intent = Create();
        var result = intent.MarkPaid("other_id", Now, Now);
        Assert.True(result.IsFailure);
        Assert.Equal("payment.provider_mismatch", result.Error.Code);
    }

    [Fact]
    public void MarkPaid_RejectsFuturePaidAt()
    {
        var intent = Create();
        var result = intent.MarkPaid("demo_chk_1", Now.AddMinutes(10), Now);
        Assert.True(result.IsFailure);
        Assert.Equal("payment.paid_at_future", result.Error.Code);
    }

    [Fact]
    public void MarkPaid_AfterLocalExpiry_IsStillAcceptedForReconciliation()
    {
        var intent = Create();
        Assert.True(intent.ExpireIfDue(Now.AddMinutes(31)));
        Assert.Equal(PaymentIntentStatus.Expired, intent.Status);

        var result = intent.MarkPaid("demo_chk_1", Now.AddMinutes(30), Now.AddMinutes(31));
        Assert.True(result.IsSuccess);
        Assert.Equal(PaymentIntentStatus.Paid, intent.Status);
    }

    [Theory]
    [InlineData(PaymentIntentStatus.Failed)]
    [InlineData(PaymentIntentStatus.Cancelled)]
    [InlineData(PaymentIntentStatus.Refunded)]
    public void MarkPaid_FromTerminalState_IsRejected(PaymentIntentStatus terminal)
    {
        var intent = Create();
        switch (terminal)
        {
            case PaymentIntentStatus.Failed:
                Assert.True(intent.MarkFailed("declined", Now).IsSuccess);
                break;
            case PaymentIntentStatus.Cancelled:
                Assert.True(intent.Cancel(Now).IsSuccess);
                break;
            case PaymentIntentStatus.Refunded:
                Assert.True(intent.MarkPaid("demo_chk_1", Now, Now).IsSuccess);
                Assert.True(intent.MarkRefunded("RF-1", Now).IsSuccess);
                break;
        }

        var result = intent.MarkPaid("demo_chk_1", Now, Now);
        Assert.True(result.IsFailure);
        Assert.Equal("payment.transition_invalid", result.Error.Code);
    }

    [Fact]
    public void MarkFailed_Expired_Cancelled_AndDisputeRefundLifecycle()
    {
        var failed = Create();
        Assert.True(failed.MarkFailed("  card declined  ", Now).IsSuccess);
        Assert.Equal(PaymentIntentStatus.Failed, failed.Status);
        Assert.Equal("card declined", failed.FailureReason);
        Assert.True(failed.MarkFailed("different", Now).IsSuccess);

        var expired = Create();
        Assert.False(expired.ExpireIfDue(Now.AddMinutes(29)));
        Assert.True(expired.ExpireIfDue(Now.AddMinutes(30)));
        Assert.Equal(PaymentIntentStatus.Expired, expired.Status);

        var cancelled = Create();
        Assert.True(cancelled.Cancel(Now).IsSuccess);
        Assert.Equal(PaymentIntentStatus.Cancelled, cancelled.Status);
        Assert.True(cancelled.Cancel(Now).IsFailure);

        var disputed = Create();
        Assert.True(disputed.MarkDisputed("chargeback", Now).IsFailure);
        Assert.True(disputed.MarkPaid("demo_chk_1", Now, Now).IsSuccess);
        Assert.True(disputed.MarkDisputed("chargeback", Now.AddHours(1)).IsSuccess);
        Assert.Equal(PaymentIntentStatus.Disputed, disputed.Status);
        Assert.Equal("chargeback", disputed.DisputeNote);

        Assert.True(disputed.MarkRefunded("", Now).IsFailure);
        Assert.True(disputed.MarkRefunded("RF-1", Now.AddHours(2)).IsSuccess);
        Assert.Equal(PaymentIntentStatus.Refunded, disputed.Status);
        Assert.Equal("RF-1", disputed.RefundReference);
        Assert.True(disputed.MarkRefunded("RF-1", Now.AddHours(3)).IsSuccess);
        Assert.True(disputed.MarkDisputed("again", Now.AddHours(4)).IsFailure);
    }

    [Fact]
    public void AllowedTransitions_MatchStateMachine()
    {
        Assert.True(PaymentIntentStates.CanTransition(PaymentIntentStatus.Pending, PaymentIntentStatus.Paid));
        Assert.True(PaymentIntentStates.CanTransition(PaymentIntentStatus.Expired, PaymentIntentStatus.Paid));
        Assert.True(PaymentIntentStates.CanTransition(PaymentIntentStatus.Paid, PaymentIntentStatus.Disputed));
        Assert.True(PaymentIntentStates.CanTransition(PaymentIntentStatus.Disputed, PaymentIntentStatus.Refunded));
        Assert.False(PaymentIntentStates.CanTransition(PaymentIntentStatus.Refunded, PaymentIntentStatus.Paid));
        Assert.False(PaymentIntentStates.CanTransition(PaymentIntentStatus.Failed, PaymentIntentStatus.Paid));
    }

    [Fact]
    public void HmacVerifier_AcceptsValidSignature_AndRejectsTamperReplayAndMalformed()
    {
        var options = Options.Create(new PaymentsOptions
        {
            Provider = "demo-hosted",
            WebhookSecret = "velora-unit-test-webhook-secret",
            WebhookToleranceSeconds = 300,
        });
        var verifier = new HmacPaymentWebhookVerifier(options);
        var now = DateTimeOffset.FromUnixTimeSeconds(1_800_000_000);
        const string body = "{\"id\":\"evt_1\",\"type\":\"payment.succeeded\"}";
        var header = Sign(body, now, "velora-unit-test-webhook-secret");

        Assert.True(verifier.TryVerify(body, header, now, out var error));
        Assert.Equal(string.Empty, error);

        // Tampered body fails.
        Assert.False(verifier.TryVerify(body + " ", header, now, out error));
        Assert.Equal("payment.webhook_signature_invalid", error);

        // Stale timestamp fails the replay window.
        Assert.False(verifier.TryVerify(body, header, now.AddSeconds(301), out error));
        Assert.Equal("payment.webhook_signature_expired", error);

        // Missing and malformed headers fail.
        Assert.False(verifier.TryVerify(body, null, now, out error));
        Assert.Equal("payment.webhook_signature_missing", error);
        Assert.False(verifier.TryVerify(body, "t=abc,v1=00", now, out error));
        Assert.Equal("payment.webhook_signature_malformed", error);
        Assert.False(verifier.TryVerify(body, "", now, out error));

        // Wrong secret fails.
        var wrongHeader = Sign(body, now, "some-other-secret-value");
        Assert.False(verifier.TryVerify(body, wrongHeader, now, out error));
        Assert.Equal("payment.webhook_signature_invalid", error);
    }

    [Fact]
    public void Options_RejectDemoProviderInProduction_AndMissingSecret()
    {
        var demo = new PaymentsOptions
        {
            Provider = "demo-hosted",
            WebhookSecret = "0123456789abcdef",
        };
        Assert.Throws<InvalidOperationException>(() => demo.EnsureValid(isProduction: true));
        demo.EnsureValid(isProduction: false);

        var missingSecret = new PaymentsOptions { Provider = "demo-hosted", WebhookSecret = "short" };
        Assert.Throws<InvalidOperationException>(() => missingSecret.EnsureValid(isProduction: false));

        var badPercent = new PaymentsOptions
        {
            Provider = "demo-hosted",
            WebhookSecret = "0123456789abcdef",
            DepositPercent = 120m,
        };
        Assert.Throws<InvalidOperationException>(() => badPercent.EnsureValid(isProduction: false));

        var real = new PaymentsOptions
        {
            Provider = "real-psp",
            WebhookSecret = "0123456789abcdef",
        };
        real.EnsureValid(isProduction: true);
    }

    private static string Sign(string body, DateTimeOffset now, string secret)
    {
        var timestamp = now.ToUnixTimeSeconds();
        var payload = $"{timestamp}.{body}";
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(payload));
        return $"t={timestamp},v1={Convert.ToHexString(hash).ToLowerInvariant()}";
    }
}
