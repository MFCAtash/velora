using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Phase 7 MVP-1 (ADR-007): hosted-checkout payment intents with provider-neutral adapter,
/// HMAC-verified provider webhooks, transactional receipt idempotency, full-payment finance
/// confirmation + order saga, deposit flow, anti-IDOR/RBAC/CSRF, and finance reconciliation CSV.
/// No card data is ever accepted or stored.
/// </summary>
[DatabaseReset]
public sealed class Phase7PaymentsTests : IAsyncDisposable
{
    private const string VehicleId = "bmw-m5-g90-2026";
    private const string Provider = "demo-hosted";
    private const string WebhookSecret = "velora-integration-test-webhook-secret";
    private const string SignatureHeader = "X-Velora-Signature";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(Phase7PaymentsTests));

    [DatabaseFact]
    public async Task FullPayment_HostedCheckout_Webhook_ConfirmsFinance_CreatesOrder_AndIsIdempotent()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var otherCustomer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var (_, quotationId, total, reference) = await CreateAcceptedQuotationAsync(customer, admin);
        Assert.Equal(126_000m, total);

        // Anti-IDOR: another customer cannot create a checkout for someone else's quotation.
        var idorCreate = await otherCustomer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.NotFound, idorCreate.StatusCode);

        // CSRF: owner POST without X-CSRF-TOKEN is rejected.
        var noCsrfRequest = new HttpRequestMessage(HttpMethod.Post, "/api/v1/commerce/payments/intents")
        {
            Content = JsonContent.Create(new { quotationId, kind = "Full" }),
        };
        noCsrfRequest.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        var noCsrfResponse = await customer.Client.SendAsync(noCsrfRequest);
        Assert.False(noCsrfResponse.IsSuccessStatusCode);

        // Customer creates a hosted-checkout intent; only opaque provider ids + URL leave the API.
        var create = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Full",
        });
        var createBody = await create.Content.ReadAsStringAsync();
        Assert.True(create.StatusCode == HttpStatusCode.Created, createBody);
        var intent = JsonSerializer.Deserialize<JsonElement>(createBody);
        var intentId = intent.GetProperty("id").GetGuid();
        var providerPaymentId = intent.GetProperty("providerPaymentId").GetString();
        Assert.False(string.IsNullOrWhiteSpace(providerPaymentId));
        Assert.StartsWith("demo_chk_", providerPaymentId);
        Assert.Equal("Pending", intent.GetProperty("status").GetString());
        Assert.Equal("Full", intent.GetProperty("kind").GetString());
        Assert.Equal(126_000m, intent.GetProperty("amount").GetDecimal());
        Assert.Equal("USD", intent.GetProperty("currency").GetString());
        Assert.Equal(Provider, intent.GetProperty("provider").GetString());
        Assert.StartsWith("https://checkout.demo.velora.invalid/checkout/", intent.GetProperty("checkoutUrl").GetString());

        // Idempotent reuse: no second checkout for an active pending intent.
        var duplicateCreate = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.Created, duplicateCreate.StatusCode);
        var duplicateIntent = await duplicateCreate.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(intentId, duplicateIntent.GetProperty("id").GetGuid());

        // Anti-IDOR read semantics + RBAC.
        Assert.Equal(HttpStatusCode.NotFound, (await otherCustomer.Client.GetAsync($"/api/v1/commerce/payments/intents/{intentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.Client.GetAsync("/api/v1/commerce/payments/intents")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.Client.GetAsync("/api/v1/commerce/payments/reconciliation.csv")).StatusCode);
        var ownerRead = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/payments/intents/{intentId}");
        Assert.Equal(intentId, ownerRead.GetProperty("id").GetGuid());

        var staffList = await finance.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/payments/intents");
        Assert.Contains(staffList.EnumerateArray(), p => p.GetProperty("id").GetGuid() == intentId);

        // A bad signature is rejected and does not mutate the intent.
        var badSignature = await PostWebhookAsync(
            providerPaymentId!,
            "evt_full_1",
            "payment.succeeded",
            total,
            "USD",
            secret: "wrong-webhook-secret-value");
        Assert.Equal(HttpStatusCode.Unauthorized, badSignature.StatusCode);

        // A signed but mismatched amount is rejected.
        var amountMismatch = await PostWebhookAsync(
            providerPaymentId!,
            "evt_full_mismatch",
            "payment.succeeded",
            total - 1m,
            "USD");
        Assert.Equal(HttpStatusCode.BadRequest, amountMismatch.StatusCode);

        // A signed success webhook marks the intent paid and auto-confirms finance.
        var paid = await PostWebhookAsync(providerPaymentId!, "evt_full_1", "payment.succeeded", total, "USD");
        var paidBody = await paid.Content.ReadAsStringAsync();
        Assert.True(paid.StatusCode == HttpStatusCode.OK, paidBody);
        var paidJson = JsonSerializer.Deserialize<JsonElement>(paidBody);
        Assert.Equal("Processed", paidJson.GetProperty("outcome").GetString());
        Assert.Equal("Paid", paidJson.GetProperty("status").GetString());

        // Replay of the same event id is a no-op.
        var replay = await PostWebhookAsync(providerPaymentId!, "evt_full_1", "payment.succeeded", total, "USD");
        Assert.Equal(HttpStatusCode.OK, replay.StatusCode);
        var replayJson = await replay.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("duplicate", replayJson.GetProperty("outcome").GetString());

        var paidIntent = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/payments/intents/{intentId}");
        Assert.Equal("Paid", paidIntent.GetProperty("status").GetString());
        Assert.True(paidIntent.TryGetProperty("paidAt", out var paidAt) && paidAt.ValueKind != JsonValueKind.Null);

        // Final invoice PDF: owner and finance can download; another customer gets anti-IDOR 404.
        var invoice = await customer.Client.GetAsync($"/api/v1/commerce/payments/intents/{intentId}/invoice.pdf");
        Assert.Equal(HttpStatusCode.OK, invoice.StatusCode);
        Assert.Equal("application/pdf", invoice.Content.Headers.ContentType?.MediaType);
        var invoiceText = Encoding.ASCII.GetString(await invoice.Content.ReadAsByteArrayAsync());
        Assert.StartsWith("%PDF-1.4", invoiceText);
        Assert.Contains("VELORA - Payment Invoice", invoiceText);
        Assert.Contains("126000.00 USD", invoiceText);
        Assert.Contains(reference, invoiceText);
        Assert.DoesNotContain("4111", invoiceText);
        Assert.Equal(HttpStatusCode.OK, (await finance.Client.GetAsync($"/api/v1/commerce/payments/intents/{intentId}/invoice.pdf")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await otherCustomer.Client.GetAsync($"/api/v1/commerce/payments/intents/{intentId}/invoice.pdf")).StatusCode);

        var quotation = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/quotations/{quotationId}");
        Assert.Equal("Accepted", quotation.GetProperty("status").GetString());
        Assert.NotEqual(JsonValueKind.Null, quotation.GetProperty("financeConfirmedAt").ValueKind);
        Assert.Equal("payment:demo-hosted", quotation.GetProperty("financeConfirmedBy").GetString());
        Assert.Equal(total, quotation.GetProperty("financeConfirmedAmount").GetDecimal());

        // Exactly one FinanceConfirmed outbox event exists despite the replay.
        using (var scope = _factory.Services.CreateScope())
        {
            var commerce = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            Assert.Equal(1, await commerce.OutboxMessages.CountAsync(m => m.Type == "sales.finance.confirmed"));
            Assert.Equal(1, await commerce.OutboxMessages.CountAsync(m => m.Type == "commerce.payment.paid"));
            Assert.Equal(1, await commerce.PaymentWebhookReceipts.CountAsync());
        }

        // The existing order saga consumes FinanceConfirmed and creates/reserves the order.
        await DispatchPendingSagaMessagesAsync();

        var orders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        var order = Assert.Single(orders.EnumerateArray());
        Assert.Equal(quotationId, order.GetProperty("quotationId").GetGuid());
        Assert.Equal("Reserved", order.GetProperty("sagaStep").GetString());
        Assert.Equal(total, order.GetProperty("totalAmount").GetDecimal());

        // Finance reconciliation CSV joins quotation + order and has no card data.
        var csv = await finance.Client.GetStringAsync("/api/v1/commerce/payments/reconciliation.csv");
        Assert.Contains("PaymentIntentId", csv);
        Assert.Contains(reference, csv);
        Assert.Contains(providerPaymentId!, csv);
        Assert.Contains("Paid", csv);
        Assert.Contains("USD", csv);
        Assert.DoesNotContain("4111", csv);

        // Manual refund is finance-only and recorded with an audit activity.
        var customerRefund = await customer.PostJsonAsync($"/api/v1/commerce/payments/intents/{intentId}/refund", new
        {
            reference = "RF-CUSTOMER",
        });
        Assert.Equal(HttpStatusCode.Forbidden, customerRefund.StatusCode);

        var refund = await finance.PostJsonAsync($"/api/v1/commerce/payments/intents/{intentId}/refund", new
        {
            reference = "RF-1",
            note = "Refunded outside PSP dashboard",
        });
        var refundBody = await refund.Content.ReadAsStringAsync();
        Assert.True(refund.StatusCode == HttpStatusCode.OK, refundBody);
        var refunded = JsonSerializer.Deserialize<JsonElement>(refundBody);
        Assert.Equal("Refunded", refunded.GetProperty("status").GetString());
        Assert.Equal("RF-1", refunded.GetProperty("refundReference").GetString());

        var activities = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/leads/{quotation.GetProperty("purchaseRequestId").GetGuid()}/activities");
        Assert.Contains(activities.EnumerateArray(), a => a.GetProperty("type").GetString() == "PaymentRefunded");
    }

    [DatabaseFact]
    public async Task DepositPayment_DoesNotConfirmFinance_AndStateConflictIsHandled()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var (_, quotationId, total, _) = await CreateAcceptedQuotationAsync(customer, admin);
        var create = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Deposit",
        });
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var intent = await create.Content.ReadFromJsonAsync<JsonElement>();
        var intentId = intent.GetProperty("id").GetGuid();
        var providerPaymentId = intent.GetProperty("providerPaymentId").GetString()!;
        Assert.Equal(12_600m, intent.GetProperty("amount").GetDecimal());
        Assert.Equal("Deposit", intent.GetProperty("kind").GetString());

        var depositPaid = await PostWebhookAsync(providerPaymentId, "evt_deposit_1", "payment.succeeded", 12_600m, "USD");
        Assert.Equal(HttpStatusCode.OK, depositPaid.StatusCode);

        var paidIntent = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/payments/intents/{intentId}");
        Assert.Equal("Paid", paidIntent.GetProperty("status").GetString());

        var quotation = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/quotations/{quotationId}");
        Assert.Equal(JsonValueKind.Null, quotation.GetProperty("financeConfirmedAt").ValueKind);

        await DispatchPendingSagaMessagesAsync();
        var orders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        Assert.Empty(orders.EnumerateArray());

        // A late failure event after payment is ignored without corrupting the paid state.
        var lateFailure = await PostWebhookAsync(providerPaymentId, "evt_deposit_late", "payment.failed", null, null, reason: "late");
        Assert.Equal(HttpStatusCode.OK, lateFailure.StatusCode);
        var lateFailureJson = await lateFailure.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("IgnoredStateConflict", lateFailureJson.GetProperty("outcome").GetString());
        var stillPaid = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/payments/intents/{intentId}");
        Assert.Equal("Paid", stillPaid.GetProperty("status").GetString());

        // Finance can record a dispute manually, then refund the disputed payment.
        var dispute = await finance.PostJsonAsync($"/api/v1/commerce/payments/intents/{intentId}/dispute", new
        {
            reference = "CB-1",
            note = "Cardholder dispute",
        });
        var disputeBody = await dispute.Content.ReadAsStringAsync();
        Assert.True(dispute.StatusCode == HttpStatusCode.OK, disputeBody);
        var disputed = JsonSerializer.Deserialize<JsonElement>(disputeBody);
        Assert.Equal("Disputed", disputed.GetProperty("status").GetString());
        Assert.Contains("CB-1", disputed.GetProperty("disputeNote").GetString());

        var refund = await finance.PostJsonAsync($"/api/v1/commerce/payments/intents/{intentId}/refund", new
        {
            reference = "RF-CB-1",
        });
        Assert.Equal(HttpStatusCode.OK, refund.StatusCode);

        // Unknown but signed provider event types are recorded and ignored.
        var unsupported = await PostWebhookAsync(providerPaymentId, "evt_unknown_type", "payment.updated", 12_600m, "USD");
        Assert.Equal(HttpStatusCode.OK, unsupported.StatusCode);
        var unsupportedJson = await unsupported.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("IgnoredUnsupported", unsupportedJson.GetProperty("outcome").GetString());

        _ = total;
    }

    [DatabaseFact]
    public async Task Deposit_ThenBalance_SettlesRemainingAndConfirmsFinance()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        var (_, quotationId, total, _) = await CreateAcceptedQuotationAsync(customer, admin);

        // Balance cannot be created before a deposit is actually paid.
        var premature = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Balance",
        });
        Assert.Equal(HttpStatusCode.Conflict, premature.StatusCode);

        var depositCreate = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Deposit",
        });
        Assert.Equal(HttpStatusCode.Created, depositCreate.StatusCode);
        var deposit = await depositCreate.Content.ReadFromJsonAsync<JsonElement>();
        var depositProviderId = deposit.GetProperty("providerPaymentId").GetString()!;
        var depositAmount = deposit.GetProperty("amount").GetDecimal();

        var depositPaid = await PostWebhookAsync(depositProviderId, "evt_dep_bal_1", "payment.succeeded", depositAmount, "USD");
        Assert.Equal(HttpStatusCode.OK, depositPaid.StatusCode);

        // Full is rejected once a deposit is paid; Balance is the settlement path.
        var fullAfterDeposit = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.Conflict, fullAfterDeposit.StatusCode);

        var balanceCreate = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Balance",
        });
        Assert.Equal(HttpStatusCode.Created, balanceCreate.StatusCode);
        var balance = await balanceCreate.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Balance", balance.GetProperty("kind").GetString());
        Assert.Equal(total - depositAmount, balance.GetProperty("amount").GetDecimal());
        var balanceProviderId = balance.GetProperty("providerPaymentId").GetString()!;

        var balancePaid = await PostWebhookAsync(balanceProviderId, "evt_bal_1", "payment.succeeded", total - depositAmount, "USD");
        Assert.Equal(HttpStatusCode.OK, balancePaid.StatusCode);

        var quotation = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/quotations/{quotationId}");
        Assert.NotEqual(JsonValueKind.Null, quotation.GetProperty("financeConfirmedAt").ValueKind);

        await DispatchPendingSagaMessagesAsync();
        var orders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        Assert.Contains(orders.EnumerateArray(), order => order.GetProperty("quotationId").GetGuid() == quotationId);
    }

    [DatabaseFact]
    public async Task FailedPayment_EmitsEvent_AndAllowsNewAttempt()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        var (purchaseRequestId, quotationId, total, _) = await CreateAcceptedQuotationAsync(customer, admin);
        var create = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var first = await create.Content.ReadFromJsonAsync<JsonElement>();
        var firstId = first.GetProperty("id").GetGuid();
        var providerPaymentId = first.GetProperty("providerPaymentId").GetString()!;

        var failed = await PostWebhookAsync(providerPaymentId, "evt_failed_1", "payment.failed", total, "USD", reason: "Insufficient funds");
        var failedBody = await failed.Content.ReadAsStringAsync();
        Assert.True(failed.StatusCode == HttpStatusCode.OK, failedBody);
        var failedJson = JsonSerializer.Deserialize<JsonElement>(failedBody);
        Assert.Equal("Failed", failedJson.GetProperty("status").GetString());

        var failedIntent = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/payments/intents/{firstId}");
        Assert.Equal("Failed", failedIntent.GetProperty("status").GetString());
        Assert.Equal("Insufficient funds", failedIntent.GetProperty("failureReason").GetString());

        // Failed intent frees the active unique index; a fresh attempt gets a new provider id.
        var retry = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.Created, retry.StatusCode);
        var second = await retry.Content.ReadFromJsonAsync<JsonElement>();
        Assert.NotEqual(firstId, second.GetProperty("id").GetGuid());
        Assert.NotEqual(providerPaymentId, second.GetProperty("providerPaymentId").GetString());

        using var scope = _factory.Services.CreateScope();
        var commerce = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        Assert.Equal(1, await commerce.OutboxMessages.CountAsync(m => m.Type == "commerce.payment.failed"));
        Assert.Equal(0, await commerce.OutboxMessages.CountAsync(m => m.Type == "sales.finance.confirmed"));

        var activities = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/leads/{purchaseRequestId}/activities");
        var types = activities.EnumerateArray().Select(a => a.GetProperty("type").GetString()).ToList();
        Assert.Contains("PaymentInitiated", types);
        Assert.Contains("PaymentFailed", types);

        // A late provider success on an already Failed intent is still real money: it must be
        // receipt-recorded as a state conflict with a manual-review activity (not a 409 retry loop).
        var lateSuccess = await PostWebhookAsync(providerPaymentId, "evt_failed_late_success", "payment.succeeded", total, "USD");
        var lateSuccessBody = await lateSuccess.Content.ReadAsStringAsync();
        Assert.True(lateSuccess.StatusCode == HttpStatusCode.OK, lateSuccessBody);
        var lateSuccessJson = JsonSerializer.Deserialize<JsonElement>(lateSuccessBody);
        Assert.Equal("IgnoredStateConflict", lateSuccessJson.GetProperty("outcome").GetString());
        Assert.Equal("Failed", lateSuccessJson.GetProperty("status").GetString());

        var unchanged = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/payments/intents/{firstId}");
        Assert.Equal("Failed", unchanged.GetProperty("status").GetString());
        var afterLate = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/leads/{purchaseRequestId}/activities");
        Assert.Contains(afterLate.EnumerateArray(), a => a.GetProperty("type").GetString() == "PaymentSucceededConflict");
        Assert.Equal(0, await commerce.OutboxMessages.CountAsync(m => m.Type == "sales.finance.confirmed"));
    }

    [DatabaseFact]
    public async Task ConflictingKinds_AreBlocked_AndCompositeKindStrings_AreRejected()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        // Pending Deposit blocks Full on the same quotation (prevents charging both).
        var (_, quotationOne, _, _) = await CreateAcceptedQuotationAsync(customer, admin);
        var deposit = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId = quotationOne,
            kind = "Deposit",
        });
        Assert.Equal(HttpStatusCode.Created, deposit.StatusCode);
        var fullWhileDepositPending = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId = quotationOne,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.Conflict, fullWhileDepositPending.StatusCode);
        Assert.Equal("payment.conflicting_intent_active", await ProblemCodeAsync(fullWhileDepositPending));

        // Pending Full blocks Deposit on the same quotation.
        var (_, quotationTwo, _, _) = await CreateAcceptedQuotationAsync(customer, admin);
        var full = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId = quotationTwo,
            kind = "Full",
        });
        Assert.Equal(HttpStatusCode.Created, full.StatusCode);
        var depositWhileFullPending = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId = quotationTwo,
            kind = "Deposit",
        });
        Assert.Equal(HttpStatusCode.Conflict, depositWhileFullPending.StatusCode);
        Assert.Equal("payment.conflicting_intent_active", await ProblemCodeAsync(depositWhileFullPending));

        // Enum.TryParse-style comma combinations and numeric strings must not be accepted.
        var composite = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId = quotationOne,
            kind = "Deposit, Full",
        });
        Assert.Equal(HttpStatusCode.BadRequest, composite.StatusCode);
        Assert.Equal("payment.kind_invalid", await ProblemCodeAsync(composite));
        var numeric = await customer.PostJsonAsync("/api/v1/commerce/payments/intents", new
        {
            quotationId = quotationOne,
            kind = "1",
        });
        Assert.Equal(HttpStatusCode.BadRequest, numeric.StatusCode);
        Assert.Equal("payment.kind_invalid", await ProblemCodeAsync(numeric));
    }

    private static async Task<string?> ProblemCodeAsync(HttpResponseMessage response)
    {
        var element = await response.Content.ReadFromJsonAsync<JsonElement>();
        return element.TryGetProperty("code", out var code) ? code.GetString() : null;
    }

    private async Task<HttpResponseMessage> PostWebhookAsync(
        string providerPaymentId,
        string eventId,
        string type,
        decimal? amount,
        string? currency,
        string? reason = null,
        string? secret = null)
    {
        var payload = new Dictionary<string, object?>
        {
            ["id"] = eventId,
            ["type"] = type,
            ["providerPaymentId"] = providerPaymentId,
            ["amount"] = amount,
            ["currency"] = currency,
            ["occurredAt"] = DateTimeOffset.UtcNow.AddSeconds(-5),
        };
        if (reason is not null)
        {
            payload["reason"] = reason;
        }

        var rawBody = JsonSerializer.Serialize(payload);
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var signature = Sign(rawBody, timestamp, secret ?? WebhookSecret);
        using var client = _factory.CreateSecureClient();
        var request = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/v1/commerce/payments/webhooks/{Provider}")
        {
            Content = new StringContent(rawBody, Encoding.UTF8, "application/json"),
        };
        request.Headers.TryAddWithoutValidation(SignatureHeader, signature);
        return await client.SendAsync(request);
    }

    private static string Sign(string rawBody, long timestamp, string secret)
    {
        var payload = $"{timestamp}.{rawBody}";
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(payload));
        return $"t={timestamp},v1={Convert.ToHexString(hash).ToLowerInvariant()}";
    }

    private static async Task<(Guid PurchaseRequestId, Guid QuotationId, decimal Total, string Reference)> CreateAcceptedQuotationAsync(
        TestAuth customer,
        TestAuth admin)
    {
        var createResponse = await customer.PostJsonAsync("/api/v1/commerce/sales/purchase-requests", new
        {
            vehicleId = VehicleId,
            customerName = "Ali Rezaei",
            customerEmail = "ali@example.com",
            customerPhone = "+989121234567",
            note = "Interested in verified availability.",
        });
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        var created = await createResponse.Content.ReadFromJsonAsync<JsonElement>();
        var purchaseRequestId = created.GetProperty("id").GetGuid();

        var quotationResponse = await admin.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/quotations", new
        {
            trimName = "Verified trim",
            currency = "USD",
            basePrice = 120_000m,
            additionalPrice = 3_500m,
            tax = 2_500m,
            priceVerifiedBy = "spoofed",
            notes = "Price verified against human source; valid 14 days.",
        });
        Assert.Equal(HttpStatusCode.OK, quotationResponse.StatusCode);
        var quotation = await quotationResponse.Content.ReadFromJsonAsync<JsonElement>();
        var quotationId = quotation.GetProperty("id").GetGuid();
        var reference = quotation.GetProperty("reference").GetString()!;
        var total = quotation.GetProperty("snapshot").GetProperty("total").GetDecimal();

        var accept = await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { });
        Assert.Equal(HttpStatusCode.OK, accept.StatusCode);

        return (purchaseRequestId, quotationId, total, reference);
    }

    /// <summary>Claims due outbox rows and dispatches them through the real dispatcher until drained.</summary>
    private async Task DispatchPendingSagaMessagesAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var source = scope.ServiceProvider.GetRequiredService<IOutboxRelaySource>();
        var dispatcher = scope.ServiceProvider.GetRequiredService<IOutboxDispatcher>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        for (var round = 0; round < 8; round++)
        {
            var batch = await source.ClaimBatchAsync(500, clock.UtcNow);
            if (batch.Count == 0)
            {
                return;
            }

            foreach (var item in batch)
            {
                await dispatcher.DispatchAsync(item);
                await source.MarkProcessedAsync(item.Id, clock.UtcNow);
            }
        }
    }

    public async ValueTask DisposeAsync() => await _factory.DisposeAsync();
}
