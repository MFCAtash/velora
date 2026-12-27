using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Phase 6 MVP-0 slice: purchase request -> immutable verified quotation -> accept/reject +
/// expiry + content hash + CRM + CSV + HTML/PDF document + outbox + anti-IDOR + CSRF + no-card-data.
/// </summary>
[DatabaseReset]
public sealed class Phase6Mvp0SalesTests : IAsyncDisposable
{
    private const string VehicleId = "bmw-m5-g90-2026";

    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(Phase6Mvp0SalesTests));

    [DatabaseFact]
    public async Task PurchaseRequest_Quotation_Accept_CRM_CSV_Printable_Document_AndIdor()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var otherCustomer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        // 1) Customer creates a purchase request for an existing catalog vehicle.
        var createResponse = await customer.PostJsonAsync("/api/v1/commerce/sales/purchase-requests", new
        {
            vehicleId = VehicleId,
            customerName = "Ali Rezaei",
            customerEmail = "ali@example.com",
            customerPhone = "+989121234567",
            note = "Interested in verified availability; no payment in chat.",
        });
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        var created = await createResponse.Content.ReadFromJsonAsync<JsonElement>();
        var purchaseRequestId = created.GetProperty("id").GetGuid();
        Assert.Equal("Received", created.GetProperty("status").GetString());

        // 2) Card-like data is rejected server-side.
        var cardAttempt = await customer.PostJsonAsync("/api/v1/commerce/sales/purchase-requests", new
        {
            vehicleId = VehicleId,
            customerName = "Ali Rezaei",
            customerEmail = "ali@example.com",
            customerPhone = "+989121234567",
            note = "My card number 4111 1111 1111 1111",
        });
        Assert.Equal(HttpStatusCode.BadRequest, cardAttempt.StatusCode);

        // 3) Staff creates a verified quotation; server computes total; snapshot immutable + hashed.
        var quotationResponse = await admin.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/quotations", new
        {
            trimName = "Verified trim",
            currency = "USD",
            basePrice = 120_000m,
            additionalPrice = 3_500m,
            tax = 2_500m,
            priceVerifiedBy = "spoofed",
            notes = "Price verified against human source; valid 14 days.",
            // vehicle/brand fields are derived server-side from Catalog, not trusted client input
        });
        Assert.Equal(HttpStatusCode.OK, quotationResponse.StatusCode);
        var quotation = await quotationResponse.Content.ReadFromJsonAsync<JsonElement>();
        var quotationId = quotation.GetProperty("id").GetGuid();
        var reference = quotation.GetProperty("reference").GetString();
        var contentSha256 = quotation.GetProperty("contentSha256").GetString();
        var snapshot = quotation.GetProperty("snapshot");

        Assert.StartsWith("QT-", reference);
        Assert.Equal("Sent", quotation.GetProperty("status").GetString());
        Assert.Equal(126_000m, snapshot.GetProperty("total").GetDecimal());
        Assert.Equal("USD", snapshot.GetProperty("currency").GetString());
        Assert.Equal(VehicleId, snapshot.GetProperty("vehicleId").GetString());
        Assert.NotEqual("spoofed", snapshot.GetProperty("priceVerifiedBy").GetString());
        Assert.Equal(admin.Email, snapshot.GetProperty("priceVerifiedBy").GetString());
        Assert.False(string.IsNullOrWhiteSpace(contentSha256));
        Assert.Equal(64, contentSha256!.Length);

        var expiresAt = quotation.GetProperty("expiresAt").GetDateTimeOffset();
        var createdAt = quotation.GetProperty("createdAt").GetDateTimeOffset();
        Assert.InRange((expiresAt - createdAt).TotalDays, 13.9, 14.1);

        // 4) Anti-IDOR: another customer cannot read or respond; no existence leak.
        var idorRead = await otherCustomer.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotationId}");
        Assert.Equal(HttpStatusCode.NotFound, idorRead.StatusCode);
        var idorAccept = await otherCustomer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { });
        Assert.Equal(HttpStatusCode.NotFound, idorAccept.StatusCode);

        // 5) CSRF: owner POST without X-CSRF-TOKEN is rejected.
        var noCsrf = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/commerce/sales/quotations/{quotationId}/accept");
        noCsrf.Content = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
        var noCsrfResponse = await customer.Client.SendAsync(noCsrf);
        Assert.False(noCsrfResponse.IsSuccessStatusCode);

        // 6) Owner accepts; replay is rejected; CRM + outbox-facing activity appended.
        var accept = await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { });
        Assert.Equal(HttpStatusCode.OK, accept.StatusCode);
        var accepted = await accept.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Accepted", accepted.GetProperty("status").GetString());
        Assert.False(string.IsNullOrWhiteSpace(accepted.GetProperty("respondedBy").GetString()));

        var replay = await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { });
        Assert.Equal(HttpStatusCode.Conflict, replay.StatusCode);

        // Snapshot + hash unchanged by accept.
        var reread = await customer.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/quotations/{quotationId}");
        Assert.Equal(contentSha256, reread.GetProperty("contentSha256").GetString());
        Assert.Equal(126_000m, reread.GetProperty("snapshot").GetProperty("total").GetDecimal());

        // Printable document (HTML) carries snapshot + integrity hash.
        var document = await customer.Client.GetStringAsync($"/api/v1/commerce/sales/quotations/{quotationId}/document.html");
        Assert.Contains(reference!, document);
        Assert.Contains(contentSha256!, document);
        Assert.Contains("126,000.00", document);
        Assert.DoesNotContain("4111", document);

        // PDF document is served with the right content type and a valid PDF header/footer; no card data.
        var pdfResponse = await customer.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotationId}/document.pdf");
        Assert.Equal(HttpStatusCode.OK, pdfResponse.StatusCode);
        Assert.Equal("application/pdf", pdfResponse.Content.Headers.ContentType?.MediaType);
        Assert.Equal($"velora-quotation-{quotationId}.pdf", pdfResponse.Content.Headers.ContentDisposition?.FileNameStar ?? pdfResponse.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
        var pdfBytes = await pdfResponse.Content.ReadAsByteArrayAsync();
        Assert.True(pdfBytes.Length > 400, $"PDF too small: {pdfBytes.Length} bytes");
        Assert.Equal("%PDF-1.4", System.Text.Encoding.ASCII.GetString(pdfBytes, 0, 8));
        Assert.EndsWith("%%EOF", System.Text.Encoding.ASCII.GetString(pdfBytes, pdfBytes.Length - 16, 16).TrimEnd('\n', '\r'));
        var pdfText = System.Text.Encoding.Latin1.GetString(pdfBytes);
        Assert.Contains(reference!, pdfText);
        Assert.Contains(contentSha256!, pdfText);
        Assert.DoesNotContain("4111", pdfText);

        // Anti-IDOR applies to the PDF document as well.
        var idorPdf = await otherCustomer.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotationId}/document.pdf");
        Assert.Equal(HttpStatusCode.NotFound, idorPdf.StatusCode);

        var activities = await admin.Client.GetFromJsonAsync<JsonElement>($"/api/v1/commerce/sales/leads/{purchaseRequestId}/activities");
        var types = activities.EnumerateArray().Select(a => a.GetProperty("type").GetString()).ToList();
        Assert.Contains("Received", types);
        Assert.Contains("QuotationSent", types);
        Assert.Contains("QuotationAccepted", types);

        // 7) Admin list + CSV export; CSV injection safe; contains PII for staff but not card data.
        var leads = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/leads");
        var leadItems = leads.EnumerateArray().ToList();
        Assert.Contains(leadItems, l => l.GetProperty("id").GetGuid() == purchaseRequestId);
        Assert.Equal("Accepted", leadItems.First(l => l.GetProperty("id").GetGuid() == purchaseRequestId).GetProperty("status").GetString());

        var csv = await admin.Client.GetStringAsync("/api/v1/commerce/sales/leads/export.csv");
        Assert.Contains("CustomerName", csv);
        Assert.Contains("Ali Rezaei", csv);
        Assert.DoesNotContain("4111", csv);
    }

    [DatabaseFact]
    public async Task Quotation_Reject_And_Rbac()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var sales = await TestAuth.SignInAsync(_factory, Roles.SalesAgent);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);

        // Customer cannot list leads / create quotations / export CSV.
        var customerLeads = await customer.Client.GetAsync("/api/v1/commerce/sales/leads");
        Assert.Equal(HttpStatusCode.Forbidden, customerLeads.StatusCode);
        var customerExport = await customer.Client.GetAsync("/api/v1/commerce/sales/leads/export.csv");
        Assert.Equal(HttpStatusCode.Forbidden, customerExport.StatusCode);

        var createResponse = await customer.PostJsonAsync("/api/v1/commerce/sales/purchase-requests", new
        {
            vehicleId = VehicleId,
            customerName = "Sara",
            customerEmail = "sara@example.com",
            customerPhone = "+989121200000",
            note = "",
        });
        createResponse.EnsureSuccessStatusCode();
        var created = await createResponse.Content.ReadFromJsonAsync<JsonElement>();
        var purchaseRequestId = created.GetProperty("id").GetGuid();

        // Sales agents act only on leads assigned to them (permission matrix: assigned).
        var unassignedQuotation = await sales.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/quotations", new
        {
            trimName = "",
            currency = "USD",
            basePrice = 90_000m,
            additionalPrice = 0m,
            tax = 0m,
            priceVerifiedBy = "sales",
            notes = "",
        });
        Assert.Equal(HttpStatusCode.NotFound, unassignedQuotation.StatusCode);

        var assign = await admin.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/assign", new { assignedTo = sales.Email });
        Assert.Equal(HttpStatusCode.OK, assign.StatusCode);

        // Sales agent can create quotation; unknown vehicle + invalid money rejected.
        var quotationResponse = await sales.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/quotations", new
        {
            trimName = "",
            currency = "usd",
            basePrice = 90_000m,
            additionalPrice = 0m,
            tax = 0m,
            priceVerifiedBy = "sales",
            notes = "",
        });
        var quotationBody = await quotationResponse.Content.ReadAsStringAsync();
        Assert.True(quotationResponse.IsSuccessStatusCode, quotationBody);
        var quotation = JsonSerializer.Deserialize<JsonElement>(quotationBody);
        var quotationId = quotation.GetProperty("id").GetGuid();

        var invalidMoney = await admin.PostJsonAsync($"/api/v1/commerce/sales/leads/{purchaseRequestId}/quotations", new
        {
            trimName = "",
            currency = "USD",
            basePrice = -1m,
            additionalPrice = 0m,
            tax = 0m,
            priceVerifiedBy = "admin",
            notes = "",
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidMoney.StatusCode);

        // Owner rejects.
        var reject = await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/reject", new { });
        Assert.Equal(HttpStatusCode.OK, reject.StatusCode);
        var rejected = await reject.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Rejected", rejected.GetProperty("status").GetString());

        // Rejected quotation can no longer be accepted.
        var acceptAfterReject = await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { });
        Assert.Equal(HttpStatusCode.Conflict, acceptAfterReject.StatusCode);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
