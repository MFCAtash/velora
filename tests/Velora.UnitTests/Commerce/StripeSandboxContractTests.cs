using System.Globalization;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using Velora.Commerce.Application.Payments;
using Velora.Commerce.Infrastructure;
using Velora.UnitTests.Fakes;
using Xunit;

namespace Velora.UnitTests.Commerce;

/// <summary>
/// Contract/simulator coverage for the sandbox-ready Stripe adapter. The stateful in-process
/// simulator mirrors the subset of the Stripe API the adapter uses (Checkout Sessions create/get
/// and Refunds create with idempotency), so the request shape, idempotency keys, signed-webhook
/// verification and normalization can be exercised without live sandbox credentials. Real
/// sandbox execution is done by <c>tools/payments/stripe-sandbox-harness.mjs</c>.
/// </summary>
public sealed class StripeSandboxContractTests
{
    private static readonly DateTimeOffset Now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
    private const string SecretKey = "sk_test_example_key";
    private const string WebhookSecret = "whsec_test_0123456789abcdef";

    private static PaymentsOptions ValidOptions() => new()
    {
        Provider = PaymentsOptions.StripeProvider,
        WebhookSecret = WebhookSecret,
        StripeSecretKey = SecretKey,
        StripeBaseUrl = "https://api.stripe.example",
        CheckoutReturnBaseUrl = "https://www.velora.example",
    };

    [Fact]
    public async Task Checkout_session_contract_roundtrip_and_signed_webhook()
    {
        var simulator = new FakeStripeApi();
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(simulator));
        var intentId = Guid.Parse("01900000-0000-7000-8000-000000000001");
        var quotationId = Guid.Parse("01900000-0000-7000-8000-000000000002");

        var created = await adapter.CreateHostedCheckoutAsync(new HostedCheckoutRequest(
            intentId, quotationId, "VEL-2026-0001", 126_000m, "USD", "Full"));
        Assert.True(created.IsSuccess);
        Assert.Equal("cs_test_1", created.Value.ProviderPaymentId);
        Assert.Equal("https://checkout.stripe.example/pay/cs_test_1", created.Value.CheckoutUrl);
        Assert.Equal(Now.AddMinutes(30), created.Value.ExpiresAt);

        // The adapter must send the idempotency key and the exact metadata/line-item fields.
        var checkoutCall = Assert.Single(simulator.Calls, call => call.StartsWith("POST /v1/checkout/sessions", StringComparison.Ordinal));
        Assert.Contains($"intent-{intentId:N}", checkoutCall);
        Assert.Contains("mode=payment", checkoutCall);
        Assert.Contains($"metadata%5Bpayment_intent_id%5D={intentId:D}", checkoutCall);
        Assert.Contains("metadata%5Bquotation_id%5D=", checkoutCall);
        Assert.Contains("metadata%5Bkind%5D=Full", checkoutCall);
        Assert.Contains("line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=12600000", checkoutCall);
        Assert.Contains("line_items%5B0%5D%5Bprice_data%5D%5Bcurrency%5D=usd", checkoutCall);

        // Customer completes the hosted checkout; the provider delivers a signed event.
        var paymentIntentId = simulator.CompletePayment("cs_test_1");
        Assert.Equal("pi_test_1", paymentIntentId);
        var eventBody = simulator.BuildEvent(
            "evt_checkout_1",
            "checkout.session.completed",
            Now,
            sessionId: "cs_test_1",
            paymentStatus: "paid");

        var verifier = new HmacPaymentWebhookVerifier(Options.Create(ValidOptions()));
        var header = Sign(eventBody, Now, WebhookSecret);
        Assert.True(verifier.TryVerify(eventBody, header, Now, out var verifyError), verifyError);

        var parsed = adapter.ParseWebhookEvent(eventBody);
        Assert.NotNull(parsed);
        Assert.Equal("evt_checkout_1", parsed!.Id);
        Assert.Equal("payment.succeeded", parsed.Type);
        Assert.Equal("cs_test_1", parsed.ProviderPaymentId);
        Assert.Equal(126_000m, parsed.Amount);
        Assert.Equal("USD", parsed.Currency);
        Assert.Equal(Now, parsed.OccurredAt);
    }

    [Fact]
    public async Task Refund_contract_resolves_payment_intent_and_replays_idempotently()
    {
        var simulator = new FakeStripeApi();
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(simulator));
        await adapter.CreateHostedCheckoutAsync(new HostedCheckoutRequest(
            Guid.NewGuid(), Guid.NewGuid(), "VEL-2026-0002", 126_000m, "USD", "Full"));

        // Before capture there is no payment_intent: refund must be refused, not posted.
        var notYetPaid = await adapter.RefundAsync("cs_test_1", 126_000m, "USD", "RMA-0");
        Assert.True(notYetPaid.IsFailure);
        Assert.Equal("payment.refund_not_available", notYetPaid.Error.Code);
        Assert.DoesNotContain(simulator.Calls, call => call.StartsWith("POST /v1/refunds", StringComparison.Ordinal));

        simulator.CompletePayment("cs_test_1");

        var first = await adapter.RefundAsync("cs_test_1", 126_000m, "USD", "RMA-1");
        Assert.True(first.IsSuccess);
        Assert.Equal("re_test_1", first.Value);

        // Replaying the same reference derives the same idempotency key and returns the same refund.
        var replay = await adapter.RefundAsync("cs_test_1", 126_000m, "USD", "RMA-1");
        Assert.True(replay.IsSuccess);
        Assert.Equal("re_test_1", replay.Value);
        var refundPosts = simulator.Calls
            .Where(call => call.StartsWith("POST /v1/refunds", StringComparison.Ordinal))
            .ToList();
        Assert.Equal(2, refundPosts.Count);
        var idempotencyKeys = refundPosts
            .Select(call => call.Split('|')[1].Trim())
            .Distinct(StringComparer.Ordinal)
            .ToList();
        Assert.Single(idempotencyKeys);
        Assert.StartsWith("key=refund-", idempotencyKeys[0]);
    }

    [Fact]
    public async Task Refund_contract_maps_failed_or_unreadable_provider_response_to_failures()
    {
        var simulator = new FakeStripeApi();
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(simulator));
        await adapter.CreateHostedCheckoutAsync(new HostedCheckoutRequest(
            Guid.NewGuid(), Guid.NewGuid(), "VEL-2026-0003", 500m, "USD", "Full"));
        simulator.CompletePayment("cs_test_1");

        simulator.RefundStatus = "failed";
        var failed = await adapter.RefundAsync("cs_test_1", 500m, "USD", "RMA-F");
        Assert.True(failed.IsFailure);
        Assert.Equal("payment.refund_failed", failed.Error.Code);

        simulator.RefundStatus = "succeeded";
        simulator.UnreadableRefundBody = true;
        var unreadable = await adapter.RefundAsync("cs_test_1", 500m, "USD", "RMA-U");
        Assert.True(unreadable.IsFailure);
        Assert.Equal("payment.provider_unavailable", unreadable.Error.Code);
    }

    [Theory]
    [InlineData("checkout.session.async_payment_succeeded", "paid", "payment.succeeded")]
    [InlineData("checkout.session.async_payment_succeeded", "unpaid", "ignored.checkout.session.async_payment_succeeded")]
    [InlineData("checkout.session.async_payment_failed", "unpaid", "payment.failed")]
    [InlineData("checkout.session.expired", "unpaid", "payment.expired")]
    public void Webhook_event_lifecycle_normalization(string providerType, string paymentStatus, string expectedType)
    {
        var simulator = new FakeStripeApi();
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(simulator));
        var body = simulator.BuildEvent("evt_lifecycle", providerType, Now, "cs_test_9", paymentStatus, lastPaymentError: "card_declined");

        var parsed = adapter.ParseWebhookEvent(body);

        Assert.NotNull(parsed);
        Assert.Equal("evt_lifecycle", parsed!.Id);
        Assert.Equal(expectedType, parsed.Type);
        Assert.Equal("cs_test_9", parsed.ProviderPaymentId);
        if (expectedType == "payment.failed")
        {
            Assert.Equal("card_declined", parsed.Reason);
        }
    }

    [Fact]
    public void Provider_dispute_and_refund_events_are_acknowledged_ignored_until_mapped()
    {
        var simulator = new FakeStripeApi();
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(simulator));

        var disputeBody = JsonSerializer.Serialize(new
        {
            id = "evt_dispute_1",
            type = "charge.dispute.created",
            created = Now.ToUnixTimeSeconds(),
            data = new { @object = new { id = "dp_test_1", amount = 12600000, currency = "usd" } },
        });
        var dispute = adapter.ParseWebhookEvent(disputeBody);
        Assert.NotNull(dispute);
        Assert.Equal("ignored.charge.dispute.created", dispute!.Type);
        Assert.Equal("dp_test_1", dispute.ProviderPaymentId);

        var refundBody = JsonSerializer.Serialize(new
        {
            id = "evt_refund_1",
            type = "charge.refunded",
            created = Now.ToUnixTimeSeconds(),
            data = new { @object = new { id = "ch_test_1", amount = 12600000, currency = "usd" } },
        });
        var refunded = adapter.ParseWebhookEvent(refundBody);
        Assert.NotNull(refunded);
        Assert.Equal("ignored.charge.refunded", refunded!.Type);

        // The unsupported-event path is receipted and acknowledged in PaymentService; the manual
        // finance refund/dispute endpoints remain the MVP-1 path until sandbox mapping is verified.
        var verifier = new HmacPaymentWebhookVerifier(Options.Create(ValidOptions()));
        Assert.True(verifier.TryVerify(disputeBody, Sign(disputeBody, Now, WebhookSecret), Now, out _));
    }

    [Fact]
    public void Stripe_signature_verifier_rejects_tampering_and_stale_timestamps()
    {
        var simulator = new FakeStripeApi();
        var body = simulator.BuildEvent("evt_sig", "checkout.session.completed", Now, "cs_test_1", "paid");
        var verifier = new HmacPaymentWebhookVerifier(Options.Create(ValidOptions()));
        var header = Sign(body, Now, WebhookSecret);

        Assert.True(verifier.TryVerify(body, header, Now, out _));
        Assert.False(verifier.TryVerify(body + " ", header, Now, out var tampered));
        Assert.Equal("payment.webhook_signature_invalid", tampered);
        Assert.False(verifier.TryVerify(body, header, Now.AddMinutes(10), out var stale));
        Assert.Equal("payment.webhook_signature_expired", stale);
        Assert.False(verifier.TryVerify(body, "t=notanumber,v1=deadbeef", Now, out var malformed));
        Assert.Equal("payment.webhook_signature_malformed", malformed);
    }

    private static string Sign(string rawBody, DateTimeOffset timestamp, string secret)
    {
        var seconds = timestamp.ToUnixTimeSeconds();
        var signedPayload = $"{seconds.ToString(CultureInfo.InvariantCulture)}.{rawBody}";
        var signature = Convert.ToHexString(HMACSHA256.HashData(
            Encoding.UTF8.GetBytes(secret),
            Encoding.UTF8.GetBytes(signedPayload))).ToLowerInvariant();
        return $"t={seconds.ToString(CultureInfo.InvariantCulture)},v1={signature}";
    }

    /// <summary>
    /// Minimal stateful simulator of the Stripe endpoints used by the adapter. It validates the
    /// same contract the adapter relies on (Bearer auth, Stripe-Version, form-encoded fields and
    /// Idempotency-Key semantics) and fails the test request with 4xx when the adapter drifts.
    /// </summary>
    private sealed class FakeStripeApi : HttpMessageHandler
    {
        private readonly Dictionary<string, Session> _sessions = new(StringComparer.Ordinal);
        private readonly Dictionary<string, string> _checkoutByIdempotencyKey = new(StringComparer.Ordinal);
        private readonly Dictionary<string, string> _refundByIdempotencyKey = new(StringComparer.Ordinal);
        private readonly Dictionary<string, string> _paymentIntentToSession = new(StringComparer.Ordinal);
        private int _nextSession;
        private int _nextPaymentIntent;
        private int _nextRefund;

        public List<string> Calls { get; } = [];

        public string RefundStatus { get; set; } = "succeeded";

        public bool UnreadableRefundBody { get; set; }

        public string CompletePayment(string sessionId)
        {
            var session = _sessions[sessionId];
            session.PaymentStatus = "paid";
            session.PaymentIntent = $"pi_test_{++_nextPaymentIntent}";
            _paymentIntentToSession[session.PaymentIntent] = sessionId;
            return session.PaymentIntent;
        }

        public string BuildEvent(
            string eventId,
            string type,
            DateTimeOffset created,
            string sessionId,
            string paymentStatus,
            string? lastPaymentError = null)
        {
            // Synthetic events (e.g. async_payment_* lifecycle cases) may not correspond to a
            // session created through the simulator; fall back to a Stripe-shaped session object.
            var session = _sessions.GetValueOrDefault(sessionId);
            var obj = new Dictionary<string, object?>
            {
                ["id"] = sessionId,
                ["object"] = "checkout.session",
                ["payment_status"] = paymentStatus,
                ["amount_total"] = session?.AmountTotal ?? 12600000,
                ["currency"] = session?.Currency ?? "usd",
                ["payment_intent"] = session?.PaymentIntent,
                ["client_reference_id"] = session?.ClientReferenceId ?? "VEL-2026-0001",
            };
            if (lastPaymentError is not null)
            {
                obj["last_payment_error"] = lastPaymentError;
            }

            return JsonSerializer.Serialize(new
            {
                id = eventId,
                type,
                created = created.ToUnixTimeSeconds(),
                data = new { @object = obj },
            });
        }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var body = request.Content is null ? string.Empty : await request.Content.ReadAsStringAsync(cancellationToken);
            Calls.Add($"{request.Method} {request.RequestUri!.AbsolutePath} | key={IdempotencyKey(request)} | {body}");

            if (request.Headers.Authorization?.Scheme != "Bearer" || request.Headers.Authorization.Parameter != SecretKey)
            {
                return Json(HttpStatusCode.Unauthorized, """{"error":{"type":"authentication_error"}}""");
            }

            if (!request.Headers.Contains("Stripe-Version"))
            {
                return Json(HttpStatusCode.BadRequest, """{"error":{"message":"Stripe-Version header missing"}}""");
            }

            var path = request.RequestUri.AbsolutePath;
            if (request.Method == HttpMethod.Post && path == "/v1/checkout/sessions")
            {
                return CreateSession(request, ParseForm(body));
            }

            if (request.Method == HttpMethod.Get && path.StartsWith("/v1/checkout/sessions/", StringComparison.Ordinal))
            {
                var id = Uri.UnescapeDataString(path["/v1/checkout/sessions/".Length..]);
                return _sessions.TryGetValue(id, out var session)
                    ? Json(HttpStatusCode.OK, SessionJson(session))
                    : Json(HttpStatusCode.NotFound, """{"error":{"type":"invalid_request_error"}}""");
            }

            if (request.Method == HttpMethod.Post && path == "/v1/refunds")
            {
                return CreateRefund(request, ParseForm(body));
            }

            return Json(HttpStatusCode.NotFound, """{"error":{"type":"invalid_request_error"}}""");
        }

        private HttpResponseMessage CreateSession(HttpRequestMessage request, Dictionary<string, string> form)
        {
            var idempotencyKey = IdempotencyKey(request);
            if (idempotencyKey is null)
            {
                return Json(HttpStatusCode.BadRequest, """{"error":{"message":"Idempotency-Key required"}}""");
            }

            if (_checkoutByIdempotencyKey.TryGetValue(idempotencyKey, out var cached))
            {
                return Json(HttpStatusCode.OK, cached);
            }

            if (!form.TryGetValue("mode", out var mode) || mode != "payment"
                || !form.TryGetValue("success_url", out var successUrl) || !Uri.TryCreate(successUrl, UriKind.Absolute, out _)
                || !form.TryGetValue("cancel_url", out var cancelUrl) || !Uri.TryCreate(cancelUrl, UriKind.Absolute, out _)
                || !form.TryGetValue("client_reference_id", out var reference) || reference.Length == 0
                || !form.TryGetValue("metadata[payment_intent_id]", out var intentId) || intentId.Length == 0
                || !form.TryGetValue("metadata[quotation_id]", out var quotationId) || quotationId.Length == 0
                || !form.TryGetValue("metadata[kind]", out var kind) || kind.Length == 0
                || !form.TryGetValue("line_items[0][quantity]", out var quantity) || quantity != "1"
                || !form.TryGetValue("line_items[0][price_data][currency]", out var currency) || currency.Length != 3
                || !form.TryGetValue("line_items[0][price_data][unit_amount]", out var unitAmount)
                || !long.TryParse(unitAmount, NumberStyles.None, CultureInfo.InvariantCulture, out var amountTotal)
                || amountTotal <= 0
                || !form.TryGetValue("line_items[0][price_data][product_data][name]", out var productName)
                || productName.Length == 0)
            {
                return Json(HttpStatusCode.BadRequest, """{"error":{"message":"checkout session fields invalid"}}""");
            }

            var session = new Session
            {
                Id = $"cs_test_{++_nextSession}",
                AmountTotal = amountTotal,
                Currency = currency,
                ClientReferenceId = reference,
                Metadata = new Dictionary<string, string>
                {
                    ["payment_intent_id"] = intentId,
                    ["quotation_id"] = quotationId,
                    ["kind"] = kind,
                },
                ExpiresAt = Now.AddMinutes(30).ToUnixTimeSeconds(),
            };
            _sessions[session.Id] = session;
            var response = SessionJson(session);
            _checkoutByIdempotencyKey[idempotencyKey] = response;
            return Json(HttpStatusCode.OK, response);
        }

        private HttpResponseMessage CreateRefund(HttpRequestMessage request, Dictionary<string, string> form)
        {
            var idempotencyKey = IdempotencyKey(request);
            if (idempotencyKey is null)
            {
                return Json(HttpStatusCode.BadRequest, """{"error":{"message":"Idempotency-Key required"}}""");
            }

            if (_refundByIdempotencyKey.TryGetValue(idempotencyKey, out var cached))
            {
                return Json(HttpStatusCode.OK, cached);
            }

            if (!form.TryGetValue("payment_intent", out var paymentIntentId)
                || !_paymentIntentToSession.TryGetValue(paymentIntentId, out var sessionId)
                || !form.TryGetValue("amount", out var amountText)
                || !long.TryParse(amountText, NumberStyles.None, CultureInfo.InvariantCulture, out var amount)
                || amount <= 0
                || amount > _sessions[sessionId].AmountTotal)
            {
                return Json(HttpStatusCode.BadRequest, """{"error":{"type":"invalid_request_error","message":"refund fields invalid"}}""");
            }

            if (UnreadableRefundBody)
            {
                return Json(HttpStatusCode.OK, "{not-json");
            }

            var response = JsonSerializer.Serialize(new
            {
                id = RefundStatus == "failed" ? $"re_fail_{++_nextRefund}" : $"re_test_{++_nextRefund}",
                @object = "refund",
                status = RefundStatus,
                amount,
                payment_intent = paymentIntentId,
            });
            _refundByIdempotencyKey[idempotencyKey] = response;
            return Json(HttpStatusCode.OK, response);
        }

        private static string SessionJson(Session session) => JsonSerializer.Serialize(new
        {
            id = session.Id,
            @object = "checkout.session",
            url = $"https://checkout.stripe.example/pay/{session.Id}",
            expires_at = session.ExpiresAt,
            payment_status = session.PaymentStatus,
            payment_intent = session.PaymentIntent,
            amount_total = session.AmountTotal,
            currency = session.Currency,
            client_reference_id = session.ClientReferenceId,
            metadata = session.Metadata,
        });

        private static string? IdempotencyKey(HttpRequestMessage request) =>
            request.Headers.TryGetValues("Idempotency-Key", out var values) ? values.FirstOrDefault() : null;

        private static Dictionary<string, string> ParseForm(string body)
        {
            var result = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var pair in body.Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var separator = pair.IndexOf('=');
                if (separator <= 0)
                {
                    continue;
                }

                var key = Uri.UnescapeDataString(pair[..separator].Replace('+', ' '));
                var value = Uri.UnescapeDataString(pair[(separator + 1)..].Replace('+', ' '));
                result[key] = value;
            }

            return result;
        }

        private static HttpResponseMessage Json(HttpStatusCode status, string body) => new(status)
        {
            Content = new StringContent(body, Encoding.UTF8, "application/json"),
        };

        private sealed class Session
        {
            public string Id { get; init; } = string.Empty;

            public long AmountTotal { get; init; }

            public string Currency { get; init; } = string.Empty;

            public string ClientReferenceId { get; init; } = string.Empty;

            public Dictionary<string, string> Metadata { get; init; } = [];

            public long ExpiresAt { get; init; }

            public string PaymentStatus { get; set; } = "unpaid";

            public string? PaymentIntent { get; set; }
        }
    }
}
