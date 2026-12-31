using System.Net;
using System.Text;
using Velora.Commerce.Application.Payments;
using Velora.Commerce.Infrastructure;
using Velora.UnitTests.Fakes;
using Xunit;

namespace Velora.UnitTests.Commerce;

public sealed class StripeCheckoutPaymentMethodTests
{
    private static readonly DateTimeOffset Now = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);

    private static PaymentsOptions ValidOptions(bool production = true) => new()
    {
        Provider = PaymentsOptions.StripeProvider,
        WebhookSecret = "whsec_test_0123456789abcdef",
        StripeSecretKey = "sk_test_example_key",
        StripeBaseUrl = "https://api.stripe.example",
        CheckoutReturnBaseUrl = "https://www.velora.example",
    };

    [Fact]
    public async Task CreateHostedCheckout_PostsCheckoutSession_AndParsesResponse()
    {
        var handler = new StubHandler(request =>
        {
            Assert.Equal(HttpMethod.Post, request.Method);
            Assert.Equal("https://api.stripe.example/v1/checkout/sessions", request.RequestUri!.ToString());
            Assert.Equal("Bearer", request.Headers.Authorization!.Scheme);
            Assert.Equal("sk_test_example_key", request.Headers.Authorization.Parameter);
            Assert.Contains("intent-", request.Headers.GetValues("Idempotency-Key").Single());
            var body = request.Content!.ReadAsStringAsync().GetAwaiter().GetResult();
            Assert.Contains("mode=payment", body);
            Assert.Contains("line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=12600000", body);
            Assert.Contains("line_items%5B0%5D%5Bprice_data%5D%5Bcurrency%5D=usd", body);
            return Json(HttpStatusCode.OK, """{"id":"cs_test_123","url":"https://checkout.stripe.example/pay/cs_test_123","expires_at":1767226800}""");
        });
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(handler));

        var result = await adapter.CreateHostedCheckoutAsync(new HostedCheckoutRequest(
            Guid.Parse("01900000-0000-7000-8000-000000000001"),
            Guid.Parse("01900000-0000-7000-8000-000000000002"),
            "VEL-2026-0001",
            126000m,
            "USD",
            "Full"));

        Assert.True(result.IsSuccess);
        Assert.Equal("cs_test_123", result.Value.ProviderPaymentId);
        Assert.Equal("https://checkout.stripe.example/pay/cs_test_123", result.Value.CheckoutUrl);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1767226800), result.Value.ExpiresAt);
    }

    [Fact]
    public async Task CreateHostedCheckout_ReturnsProviderUnavailable_OnHttpOrParseFailure()
    {
        var failing = new StripeCheckoutPaymentMethod(
            ValidOptions(),
            new FakeClock(Now),
            new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.BadGateway))));
        var failed = await failing.CreateHostedCheckoutAsync(new HostedCheckoutRequest(Guid.NewGuid(), Guid.NewGuid(), "VEL-1", 10m, "USD", "Full"));
        Assert.True(failed.IsFailure);
        Assert.Equal("payment.provider_unavailable", failed.Error.Code);

        var unreadable = new StripeCheckoutPaymentMethod(
            ValidOptions(),
            new FakeClock(Now),
            new HttpClient(new StubHandler(_ => Json(HttpStatusCode.OK, "{\"id\":\"cs_1\"}"))));
        var invalid = await unreadable.CreateHostedCheckoutAsync(new HostedCheckoutRequest(Guid.NewGuid(), Guid.NewGuid(), "VEL-1", 10m, "USD", "Full"));
        Assert.True(invalid.IsFailure);
        Assert.Equal("payment.provider_unavailable", invalid.Error.Code);
    }

    [Fact]
    public async Task RefundAsync_ResolvesPaymentIntent_AndPostsFullRefund()
    {
        var calls = new List<string>();
        var handler = new StubHandler(request =>
        {
            calls.Add($"{request.Method} {request.RequestUri!.AbsolutePath}");
            if (request.Method == HttpMethod.Get)
            {
                return Json(HttpStatusCode.OK, """{"id":"cs_test_123","payment_intent":"pi_test_123","amount_total":12600000,"currency":"usd"}""");
            }

            var body = request.Content!.ReadAsStringAsync().GetAwaiter().GetResult();
            Assert.Contains("payment_intent=pi_test_123", body);
            Assert.Contains("amount=12600000", body);
            Assert.Contains("metadata%5Breference%5D=RMA-1", body);
            Assert.StartsWith("refund-", request.Headers.GetValues("Idempotency-Key").Single());
            return Json(HttpStatusCode.OK, """{"id":"re_test_123","status":"succeeded"}""");
        });
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(handler));

        var result = await adapter.RefundAsync("cs_test_123", 126000m, "USD", "RMA-1");

        Assert.True(result.IsSuccess);
        Assert.Equal("re_test_123", result.Value);
        Assert.Equal(["GET /v1/checkout/sessions/cs_test_123", "POST /v1/refunds"], calls);
    }

    [Fact]
    public async Task RefundAsync_FailsWhenCheckoutHasNoCapturedPayment()
    {
        var handler = new StubHandler(_ => Json(HttpStatusCode.OK, """{"id":"cs_test_123","payment_intent":null}"""));
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(handler));

        var result = await adapter.RefundAsync("cs_test_123", 10m, "USD", "RMA-1");

        Assert.True(result.IsFailure);
        Assert.Equal("payment.refund_not_available", result.Error.Code);
    }

    [Fact]
    public void ParseWebhookEvent_MapsCheckoutSessionLifecycle()
    {
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.OK))));

        var completed = adapter.ParseWebhookEvent(
            """{"id":"evt_1","type":"checkout.session.completed","created":1767225600,"data":{"object":{"id":"cs_test_123","payment_status":"paid","amount_total":12600000,"currency":"usd"}}}""");
        Assert.NotNull(completed);
        Assert.Equal("evt_1", completed!.Id);
        Assert.Equal("payment.succeeded", completed.Type);
        Assert.Equal("cs_test_123", completed.ProviderPaymentId);
        Assert.Equal(126000m, completed.Amount);
        Assert.Equal("USD", completed.Currency);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1767225600), completed.OccurredAt);

        var unpaid = adapter.ParseWebhookEvent(
            """{"id":"evt_2","type":"checkout.session.completed","data":{"object":{"id":"cs_test_123","payment_status":"unpaid","amount_total":12600000,"currency":"usd"}}}""");
        Assert.Equal("ignored.checkout.session.completed", unpaid!.Type);

        var expired = adapter.ParseWebhookEvent(
            """{"id":"evt_3","type":"checkout.session.expired","data":{"object":{"id":"cs_test_123"}}}""");
        Assert.Equal("payment.expired", expired!.Type);
    }

    [Fact]
    public void ParseWebhookEvent_HandlesMalformedShapesWithoutThrowing()
    {
        var adapter = new StripeCheckoutPaymentMethod(ValidOptions(), new FakeClock(Now), new HttpClient(new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.OK))));

        // Valid JSON that is not an event object must not throw an uncaught InvalidOperationException.
        Assert.Null(adapter.ParseWebhookEvent("[]"));
        Assert.Null(adapter.ParseWebhookEvent("\"not-an-event\""));

        // Non-object data/object payloads degrade to a shape-less event instead of throwing.
        var malformedData = adapter.ParseWebhookEvent("""{"id":"evt_4","type":"checkout.session.expired","data":[]}""");
        Assert.NotNull(malformedData);
        Assert.Equal("evt_4", malformedData!.Id);
        Assert.Null(malformedData.ProviderPaymentId);

        var malformedObject = adapter.ParseWebhookEvent("""{"id":"evt_5","type":"checkout.session.expired","data":{"object":[]}}""");
        Assert.NotNull(malformedObject);
        Assert.Null(malformedObject!.ProviderPaymentId);

        // An unrepresentable Unix timestamp falls back to no occurred-at instead of throwing.
        var badTimestamp = adapter.ParseWebhookEvent(
            """{"id":"evt_6","type":"checkout.session.expired","created":99999999999999999,"data":{"object":{"id":"cs_test_123"}}}""");
        Assert.NotNull(badTimestamp);
        Assert.Null(badTimestamp!.OccurredAt);
        Assert.Equal("cs_test_123", badTimestamp.ProviderPaymentId);
    }

    [Fact]
    public void Options_StripeProvider_RequiresSecretAndHttpsInProduction()
    {
        var missing = new PaymentsOptions
        {
            Provider = PaymentsOptions.StripeProvider,
            WebhookSecret = "whsec_test_0123456789abcdef",
        };
        Assert.Throws<InvalidOperationException>(() => missing.EnsureValid(isProduction: false));

        var httpInProd = ValidOptions();
        httpInProd.StripeBaseUrl = "http://api.stripe.example";
        Assert.Throws<InvalidOperationException>(() => httpInProd.EnsureValid(isProduction: true));
        httpInProd.EnsureValid(isProduction: false);

        ValidOptions().EnsureValid(isProduction: true);
    }

    private static HttpResponseMessage Json(HttpStatusCode status, string body) => new(status)
    {
        Content = new StringContent(body, Encoding.UTF8, "application/json"),
    };

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(respond(request));
    }
}
