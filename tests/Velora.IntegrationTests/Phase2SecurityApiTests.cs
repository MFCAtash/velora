using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;
using Velora.Identity.Application;
using Velora.Identity.Domain;
using Velora.Identity.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Phase 2 security hardening against the real host + PostgreSQL: fresh step-up for role
/// assignment (canonical roles + audit), SalesAgent assignment scope (anti-IDOR), LIKE wildcard
/// escaping for unusual emails, finance/payment endpoint grants + private proof storage, and the
/// SalesManager wildcard removal plus Catalog:read on import reads.
/// </summary>
[DatabaseReset]
public sealed class Phase2SecurityApiTests : IAsyncDisposable
{
    private const string VehicleId = "bmw-m5-g90-2026";
    private const string FinanceQuotationsPath = "/api/v1/commerce/sales/finance-quotations";
    private const string FinanceExportPath = "/api/v1/commerce/sales/leads/finance-export.csv";
    private const string ProofPath = "/api/v1/commerce/sales/finance-proof";

    private static readonly string VehicleCsvHeader = string.Join(
        ',',
        VehicleCsvParser.RequiredHeaders.Concat(VehicleCsvParser.OptionalHeaders));

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(Phase2SecurityApiTests));

    [DatabaseFact]
    public async Task Step_up_role_assignment_enforces_fresh_mfa_canonical_roles_and_audit()
    {
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        await using var factory = VeloraApiFactory.CreateWithTimeProvider(typeof(Phase2SecurityApiTests), clock);
        await using var admin = await TestAuth.SignInAsync(factory, Roles.Admin);
        await using var target = await TestAuth.SignInAsync(factory, Roles.Customer);

        var rolesPath = $"/api/v1/auth/users/{target.UserId}/roles";
        var stepUpPath = "/api/v1/auth/step-up";

        // Fresh login step-up allows role assignment; role is stored canonical-cased.
        var assignFinance = await admin.PostJsonAsync(rolesPath, new { role = " finance " });
        Assert.Equal(HttpStatusCode.NoContent, assignFinance.StatusCode);
        var afterFinance = await ReadRolesAsync(factory, target.UserId);
        Assert.Contains(Roles.Finance, afterFinance);
        Assert.DoesNotContain("finance", afterFinance);

        // Unknown roles are rejected as validation problems and never persisted.
        var invalid = await admin.PostJsonAsync(rolesPath, new { role = "SuperUser" });
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
        Assert.Equal("role.invalid", await ReadProblemCodeAsync(invalid));
        Assert.Equal(afterFinance, await ReadRolesAsync(factory, target.UserId));

        // The step-up claim is fresh for 15 minutes; after that the cookie is still valid but the
        // sensitive endpoint refuses until the caller re-authenticates.
        clock.Advance(TimeSpan.FromMinutes(16));
        var stale = await admin.PostJsonAsync(rolesPath, new { role = "support" });
        Assert.Equal(HttpStatusCode.Forbidden, stale.StatusCode);
        Assert.DoesNotContain(Roles.Support, await ReadRolesAsync(factory, target.UserId));

        // Wrong password fails re-authentication.
        var wrongPassword = await admin.PostJsonAsync(stepUpPath, new
        {
            password = "Wrong!Passw0rd9",
            mfaCode = admin.MfaCode(),
        });
        Assert.Equal(HttpStatusCode.Unauthorized, wrongPassword.StatusCode);
        Assert.Equal("application/problem+json", wrongPassword.Content.Headers.ContentType?.MediaType);

        // Valid password without MFA reports the specific MFA-required problem.
        var missingMfa = await admin.PostJsonAsync(stepUpPath, new
        {
            password = TestAuth.DefaultPassword,
            mfaCode = (string?)null,
        });
        Assert.Equal(HttpStatusCode.Unauthorized, missingMfa.StatusCode);
        Assert.Equal("auth.step_up_mfa_required", await ReadProblemCodeAsync(missingMfa));

        // Password + TOTP refreshes the step-up claim; the sensitive call succeeds again.
        var stepUp = await admin.PostJsonAsync(stepUpPath, new
        {
            password = TestAuth.DefaultPassword,
            mfaCode = admin.MfaCode(),
        });
        Assert.Equal(HttpStatusCode.NoContent, stepUp.StatusCode);

        var assignSupport = await admin.PostJsonAsync(rolesPath, new { role = "support" });
        Assert.Equal(HttpStatusCode.NoContent, assignSupport.StatusCode);
        var finalRoles = await ReadRolesAsync(factory, target.UserId);
        Assert.Contains(Roles.Finance, finalRoles);
        Assert.Contains(Roles.Support, finalRoles);
        Assert.DoesNotContain("support", finalRoles);

        // Each attempt is audited with the real actor and outcome.
        using var scope = factory.Services.CreateScope();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(
            Module: "Identity",
            ActorUserId: admin.UserId,
            Action: "admin.assign-role",
            Resource: "User",
            PageSize: 200));
        var forTarget = events.Items.Where(e => e.ResourceId == target.UserId.ToString()).ToList();
        Assert.Equal(2, forTarget.Count(e => e.Outcome == "success"));
        Assert.Equal(1, forTarget.Count(e => e.Outcome == "failure"));
    }

    [DatabaseFact]
    public async Task Revoked_or_password_reset_sessions_invalidate_existing_cookie()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        Assert.Equal(HttpStatusCode.OK, (await customer.Client.GetAsync("/api/v1/auth/me")).StatusCode);

        var logoutAll = await customer.PostJsonAsync($"/api/v1/auth/logout-all?userId={customer.UserId}", new { });
        Assert.Equal(HttpStatusCode.NoContent, logoutAll.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await customer.Client.GetAsync("/api/v1/auth/me")).StatusCode);

        await using var second = await TestAuth.SignInAsync(_factory, Roles.Customer);
        Assert.Equal(HttpStatusCode.OK, (await second.Client.GetAsync("/api/v1/auth/me")).StatusCode);
        using (var scope = _factory.Services.CreateScope())
        {
            var identity = scope.ServiceProvider.GetRequiredService<IIdentityService>();
            var issued = await identity.ForgotPasswordAsync(second.Email);
            Assert.True(issued.IsSuccess, issued.Error?.Message);
            Assert.False(string.IsNullOrWhiteSpace(issued.Value));
            var reset = await identity.ResetPasswordAsync(issued.Value!, "BrandNew!Pass9Word-Strong");
            Assert.True(reset.IsSuccess, reset.Error?.Message);
        }

        // The pre-reset cookie belongs to a session stamped with the old SecurityStamp and must be rejected.
        Assert.Equal(HttpStatusCode.Unauthorized, (await second.Client.GetAsync("/api/v1/auth/me")).StatusCode);
    }

    [DatabaseFact]
    public async Task SalesAgent_is_scoped_to_assigned_records_and_Support_is_lead_order_read_update_only()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var agentA = await TestAuth.SignInAsync(_factory, Roles.SalesAgent);
        await using var agentB = await TestAuth.SignInAsync(_factory, Roles.SalesAgent);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.SalesManager);
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var lead1 = await CreateLeadAsync(customer, "Lead One", "lead-one@example.com");
        var lead2 = await CreateLeadAsync(customer, "Lead Two", "lead-two@example.com");
        await AssignLeadAsync(admin, lead1, agentA.Email);
        await AssignLeadAsync(admin, lead2, agentB.Email);

        // Leads: list, CSV, CRM activities and mutations are restricted to assigned leads.
        AssertSingleId(lead1, await ReadIdsAsync(agentA.Client, "/api/v1/commerce/sales/leads"));
        var agentACsv = await agentA.Client.GetStringAsync("/api/v1/commerce/sales/leads/export.csv");
        Assert.Contains("Lead One", agentACsv);
        Assert.DoesNotContain("Lead Two", agentACsv);

        Assert.Equal(HttpStatusCode.OK, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/leads/{lead1}/activities")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/leads/{lead2}/activities")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.PostJsonAsync($"/api/v1/commerce/sales/leads/{lead2}/contacted", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await agentA.PostJsonAsync($"/api/v1/commerce/sales/leads/{lead1}/contacted", new { })).StatusCode);

        // Quotations: agentA can create/read only on its own lead.
        var (quotation1, total1) = await CreateQuotationAsync(agentA, lead1);
        var (quotation2, total2) = await CreateQuotationAsync(admin, lead2);

        AssertSingleId(quotation1, await ReadIdsAsync(agentA.Client, "/api/v1/commerce/sales/quotations"));
        Assert.Equal(HttpStatusCode.OK, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotation1}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotation2}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotation2}/document.pdf")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotation2}/reject", new { })).StatusCode);

        // Finance confirmation + saga creates one order per quotation for order-scope assertions.
        Assert.Equal(HttpStatusCode.OK, (await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotation1}/accept", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotation2}/accept", new { })).StatusCode);
        await ConfirmFinanceAsync(finance, quotation1, total1, "BANK-PHASE2-SCOPE-A");
        await ConfirmFinanceAsync(finance, quotation2, total2, "BANK-PHASE2-SCOPE-B");
        await DispatchPendingSagaMessagesAsync();

        var adminOrders = await admin.Client.GetFromJsonAsync<JsonElement>("/api/v1/commerce/sales/orders");
        var orderItems = adminOrders.EnumerateArray().ToList();
        Assert.Equal(2, orderItems.Count);
        var order1 = orderItems.Single(o => o.GetProperty("quotationId").GetGuid() == quotation1).GetProperty("id").GetGuid();
        var order2 = orderItems.Single(o => o.GetProperty("quotationId").GetGuid() == quotation2).GetProperty("id").GetGuid();

        AssertSingleId(order1, await ReadIdsAsync(agentA.Client, "/api/v1/commerce/sales/orders"));
        AssertSingleId(order2, await ReadIdsAsync(agentB.Client, "/api/v1/commerce/sales/orders"));
        Assert.Equal(HttpStatusCode.OK, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/orders/{order1}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/orders/{order2}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.Client.GetAsync($"/api/v1/commerce/sales/orders/{order2}/timeline")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.PostJsonAsync(
            $"/api/v1/commerce/sales/orders/{order2}/transitions",
            new { toStatus = "Preparation", note = "not mine" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await agentA.PutJsonAsync(
            $"/api/v1/commerce/sales/orders/{order2}/delivery",
            DeliveryBody())).StatusCode);

        // Assigned order mutations work for the owning agent.
        Assert.Equal(HttpStatusCode.OK, (await agentA.PostJsonAsync(
            $"/api/v1/commerce/sales/orders/{order1}/transitions",
            new { toStatus = "Preparation", note = "mine" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await agentA.PutJsonAsync(
            $"/api/v1/commerce/sales/orders/{order1}/delivery",
            DeliveryBody())).StatusCode);

        // Managers keep unrestricted read access.
        Assert.Equal(2, (await ReadIdsAsync(manager.Client, "/api/v1/commerce/sales/leads")).Count);
        Assert.Equal(2, (await ReadIdsAsync(manager.Client, "/api/v1/commerce/sales/quotations")).Count);
        Assert.Equal(2, (await ReadIdsAsync(manager.Client, "/api/v1/commerce/sales/orders")).Count);
        Assert.Equal(HttpStatusCode.OK, (await manager.Client.GetAsync($"/api/v1/commerce/sales/orders/{order2}")).StatusCode);

        // Support reads leads and orders (and updates leads) but has no quotation grant and cannot
        // drive order mutations.
        Assert.Equal(2, (await ReadIdsAsync(support.Client, "/api/v1/commerce/sales/leads")).Count);
        Assert.Equal(HttpStatusCode.OK, (await support.Client.GetAsync($"/api/v1/commerce/sales/leads/{lead2}/activities")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await support.PostJsonAsync(
            $"/api/v1/commerce/sales/leads/{lead2}/follow-up",
            new { followUpAt = DateTimeOffset.UtcNow.AddDays(2) })).StatusCode);
        Assert.Equal(2, (await ReadIdsAsync(support.Client, "/api/v1/commerce/sales/orders")).Count);
        Assert.Equal(HttpStatusCode.OK, (await support.Client.GetAsync($"/api/v1/commerce/sales/orders/{order1}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await support.Client.GetAsync($"/api/v1/commerce/sales/orders/{order1}/timeline")).StatusCode);

        Assert.Equal(HttpStatusCode.Forbidden, (await support.Client.GetAsync("/api/v1/commerce/sales/quotations")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await support.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotation1}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await support.Client.GetAsync($"/api/v1/commerce/sales/quotations/{quotation1}/document.html")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await support.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotation1}/accept", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await support.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotation1}/reject", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await support.PostJsonAsync(
            $"/api/v1/commerce/sales/orders/{order1}/transitions",
            new { toStatus = "Logistics", note = "support cannot transition" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await support.PutJsonAsync(
            $"/api/v1/commerce/sales/orders/{order1}/delivery",
            DeliveryBody())).StatusCode);
    }

    [DatabaseFact]
    public async Task Like_wildcard_characters_in_assignee_emails_do_not_widen_sales_scope()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var underscoreAgent = await TestAuth.SignInWithEmailAsync(_factory, "agent_1@example.com", Roles.SalesAgent);
        await using var percentAgent = await TestAuth.SignInWithEmailAsync(_factory, "sales%agent@example.com", Roles.SalesAgent);

        var underscoreBait = await CreateLeadAsync(customer, "Underscore Bait", "bait-one@example.com");
        var underscoreOwn = await CreateLeadAsync(customer, "Underscore Own", "own-one@example.com");
        var percentBait = await CreateLeadAsync(customer, "Percent Bait", "bait-two@example.com");
        var percentOwn = await CreateLeadAsync(customer, "Percent Own", "own-two@example.com");

        // Without escaping, `_` would match the `X` in agentX1 and `%` would match `XYZ`.
        await AssignLeadAsync(admin, underscoreBait, "agentX1@example.com");
        await AssignLeadAsync(admin, underscoreOwn, underscoreAgent.Email);
        await AssignLeadAsync(admin, percentBait, "salesXYZagent@example.com");
        await AssignLeadAsync(admin, percentOwn, percentAgent.Email);

        AssertSingleId(underscoreOwn, await ReadIdsAsync(underscoreAgent.Client, "/api/v1/commerce/sales/leads"));
        var underscoreCsv = await underscoreAgent.Client.GetStringAsync("/api/v1/commerce/sales/leads/export.csv");
        Assert.Contains("Underscore Own", underscoreCsv);
        Assert.DoesNotContain("Underscore Bait", underscoreCsv);
        Assert.Equal(HttpStatusCode.NotFound, (await underscoreAgent.Client.GetAsync(
            $"/api/v1/commerce/sales/leads/{underscoreBait}/activities")).StatusCode);

        AssertSingleId(percentOwn, await ReadIdsAsync(percentAgent.Client, "/api/v1/commerce/sales/leads"));
        var percentCsv = await percentAgent.Client.GetStringAsync("/api/v1/commerce/sales/leads/export.csv");
        Assert.Contains("Percent Own", percentCsv);
        Assert.DoesNotContain("Percent Bait", percentCsv);
    }

    [DatabaseFact]
    public async Task Finance_endpoints_require_payment_permission_and_proofs_are_private()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);
        await using var salesManager = await TestAuth.SignInAsync(_factory, Roles.SalesManager);
        await using var salesAgent = await TestAuth.SignInAsync(_factory, Roles.SalesAgent);
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);

        var lead = await CreateLeadAsync(customer, "Payment Lead", "payment@example.com");
        var (quotationId, total) = await CreateQuotationAsync(admin, lead);
        Assert.Equal(HttpStatusCode.OK, (await customer.PostJsonAsync($"/api/v1/commerce/sales/quotations/{quotationId}/accept", new { })).StatusCode);

        var deniedCallers = new (string Name, TestAuth Auth)[]
        {
            ("Customer", customer),
            ("SalesManager", salesManager),
            ("SalesAgent", salesAgent),
            ("Support", support),
        };
        var proofBytes = Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF");
        var fakeAssetId = new string('0', 32) + ".pdf";

        foreach (var (name, caller) in deniedCallers)
        {
            Assert.True(
                (await caller.Client.GetAsync(FinanceQuotationsPath)).StatusCode == HttpStatusCode.Forbidden,
                $"{name} must not list finance quotations.");
            Assert.True(
                (await caller.Client.GetAsync(FinanceExportPath)).StatusCode == HttpStatusCode.Forbidden,
                $"{name} must not export finance confirmations.");
            Assert.True(
                (await caller.PostFileAsync(ProofPath, "file", "proof.pdf", "application/pdf", proofBytes)).StatusCode == HttpStatusCode.Forbidden,
                $"{name} must not upload finance proofs.");
            Assert.True(
                (await caller.Client.GetAsync($"{ProofPath}/{fakeAssetId}")).StatusCode == HttpStatusCode.Forbidden,
                $"{name} must not read finance proofs.");
            Assert.True(
                (await caller.PostJsonAsync(
                    $"/api/v1/commerce/sales/quotations/{quotationId}/confirm-finance",
                    ConfirmFinanceBody(total, $"BANK-PHASE2-DENIED-{name}"))).StatusCode == HttpStatusCode.Forbidden,
                $"{name} must not confirm finance.");
        }

        // Finance and Admin may list and export.
        Assert.Equal(HttpStatusCode.OK, (await finance.Client.GetAsync(FinanceQuotationsPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await finance.Client.GetAsync(FinanceExportPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.Client.GetAsync(FinanceQuotationsPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.Client.GetAsync(FinanceExportPath)).StatusCode);

        var uploadedAssetIds = new List<string>();
        try
        {
            foreach (var uploader in new[] { finance, admin })
            {
                var upload = await uploader.PostFileAsync(ProofPath, "file", "proof.pdf", "application/pdf", proofBytes);
                Assert.Equal(HttpStatusCode.OK, upload.StatusCode);
                var uploaded = await upload.Content.ReadFromJsonAsync<JsonElement>();
                var assetId = uploaded.GetProperty("proofAssetId").GetString();
                Assert.False(string.IsNullOrWhiteSpace(assetId));
                uploadedAssetIds.Add(assetId!);
            }

            var proofAssetId = uploadedAssetIds[0];
            foreach (var reader in new[] { finance, admin })
            {
                var download = await reader.Client.GetAsync($"{ProofPath}/{proofAssetId}");
                Assert.Equal(HttpStatusCode.OK, download.StatusCode);
                Assert.Equal("application/pdf", download.Content.Headers.ContentType?.MediaType);
                Assert.Equal(proofBytes, await download.Content.ReadAsByteArrayAsync());
            }

            foreach (var (name, caller) in deniedCallers)
            {
                Assert.True(
                    (await caller.Client.GetAsync($"{ProofPath}/{proofAssetId}")).StatusCode == HttpStatusCode.Forbidden,
                    $"{name} must not read an uploaded finance proof.");
            }

            // Still unconfirmed after the denied attempts.
            var listed = await finance.Client.GetFromJsonAsync<JsonElement>(FinanceQuotationsPath);
            var item = listed.EnumerateArray().Single(q => q.GetProperty("id").GetGuid() == quotationId);
            Assert.Equal("Accepted", item.GetProperty("status").GetString());
            Assert.True(
                !item.TryGetProperty("financeConfirmedAt", out var confirmedAt)
                || confirmedAt.ValueKind == JsonValueKind.Null);

            var confirm = await finance.PostJsonAsync(
                $"/api/v1/commerce/sales/quotations/{quotationId}/confirm-finance",
                ConfirmFinanceBody(total, "BANK-PHASE2-PROOF-OK", proofAssetId));
            Assert.Equal(HttpStatusCode.OK, confirm.StatusCode);
            var confirmed = await confirm.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(proofAssetId, confirmed.GetProperty("financeProofAssetId").GetString());
            Assert.Equal(finance.Email, confirmed.GetProperty("financeConfirmedBy").GetString());
            Assert.Equal(finance.UserId, confirmed.GetProperty("financeConfirmedByUserId").GetGuid());
        }
        finally
        {
            foreach (var assetId in uploadedAssetIds)
            {
                var path = Path.Combine(Directory.GetCurrentDirectory(), "artifacts", "proof", "finance", assetId);
                if (File.Exists(path)) File.Delete(path);
            }
        }
    }

    [DatabaseFact]
    public async Task SalesManager_has_no_wildcard_and_vehicle_import_reads_require_catalog_permission()
    {
        await using var editor = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        await using var agent = await TestAuth.SignInAsync(_factory, Roles.SalesAgent);
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        await using var manager = await TestAuth.SignInAsync(_factory, Roles.SalesManager);
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var csv = VehicleCsvHeader + "\n" + VehicleCsvRow("phase2-security-import-2026");
        var previewResponse = await editor.PostFileAsync(
            "/api/v1/catalog/vehicle-imports",
            "file",
            "vehicles.csv",
            "text/csv",
            Encoding.UTF8.GetBytes(csv));
        Assert.Equal(HttpStatusCode.OK, previewResponse.StatusCode);
        var preview = await previewResponse.Content.ReadFromJsonAsync<VehicleImportPreviewDto>();
        Assert.NotNull(preview);
        Assert.NotEqual(Guid.Empty, preview!.BatchId);

        var importPath = $"/api/v1/catalog/vehicle-imports/{preview.BatchId}";
        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync(importPath)).StatusCode);

        // Import batches are staff-readable only with Catalog:read (customers fail the owner rule).
        Assert.Equal(HttpStatusCode.Forbidden, (await customer.Client.GetAsync(importPath)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await support.Client.GetAsync(importPath)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.Client.GetAsync(importPath)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await finance.Client.GetAsync(importPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await agent.Client.GetAsync(importPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await editor.Client.GetAsync(importPath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.Client.GetAsync(importPath)).StatusCode);

        // SalesManager no longer receives `*` grants: platform admin surfaces are denied...
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.Client.GetAsync("/api/v1/platform/admin/feature-flags")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await manager.Client.GetAsync("/api/v1/platform/outbox/stats")).StatusCode);

        // ...while the explicit sales/listing/price grants still work.
        Assert.Equal(HttpStatusCode.OK, (await manager.Client.GetAsync("/api/v1/commerce/sales/leads")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await manager.Client.GetAsync("/api/v1/commerce/sales/quotations")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await manager.Client.GetAsync("/api/v1/commerce/sales/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await manager.Client.GetAsync("/api/v1/commerce/price-book")).StatusCode);
    }

    [DatabaseFact]
    public async Task Account_self_service_profile_sessions_export_password_and_deletion()
    {
        await using var customer = await TestAuth.SignInAsync(_factory, Roles.Customer);
        await using var other = await TestAuth.SignInAsync(_factory, Roles.Customer);

        // Profile display name is trimmed and bounded.
        var put = await customer.PutJsonAsync("/api/v1/auth/me/profile", new { displayName = "  Ali Driver  " });
        Assert.Equal(HttpStatusCode.NoContent, put.StatusCode);
        var me = await customer.Client.GetFromJsonAsync<JsonElement>("/api/v1/auth/me");
        Assert.Equal("Ali Driver", me.GetProperty("displayName").GetString());
        var tooLong = await customer.PutJsonAsync("/api/v1/auth/me/profile", new { displayName = new string('x', 121) });
        Assert.Equal(HttpStatusCode.BadRequest, tooLong.StatusCode);
        Assert.Equal("profile.display_name_too_long", await ReadProblemCodeAsync(tooLong));

        // Sessions expose metadata only and revocation is owner-scoped (foreign id -> 404, no IDOR).
        var sessionsResponse = await customer.Client.GetAsync("/api/v1/auth/me/sessions");
        Assert.Equal(HttpStatusCode.OK, sessionsResponse.StatusCode);
        var sessions = (await sessionsResponse.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray().ToList();
        var current = Assert.Single(sessions);
        Assert.True(current.GetProperty("isCurrent").GetBoolean());
        Assert.Equal("integration-test", current.GetProperty("device").GetString());
        var sessionId = current.GetProperty("id").GetGuid();

        var foreignRevoke = await other.DeleteAsync($"/api/v1/auth/me/sessions/{sessionId}");
        Assert.Equal(HttpStatusCode.NotFound, foreignRevoke.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await customer.Client.GetAsync("/api/v1/auth/me")).StatusCode);

        // Data export never leaks secrets or hashes.
        var exportResponse = await customer.Client.GetAsync("/api/v1/auth/me/export");
        Assert.Equal(HttpStatusCode.OK, exportResponse.StatusCode);
        var exportText = await exportResponse.Content.ReadAsStringAsync();
        Assert.DoesNotContain("Sup3rSecret", exportText);
        Assert.DoesNotContain("passwordHash", exportText, StringComparison.OrdinalIgnoreCase);
        var exported = JsonDocument.Parse(exportText).RootElement;
        Assert.Equal(customer.Email, exported.GetProperty("email").GetString());
        Assert.Equal("Ali Driver", exported.GetProperty("displayName").GetString());

        // Deletion and password change both require the current password.
        var badDelete = await customer.PostJsonAsync("/api/v1/auth/me/delete", new { password = "Wrong!Passw0rd9" });
        Assert.Equal(HttpStatusCode.BadRequest, badDelete.StatusCode);
        Assert.Equal("password.current_invalid", await ReadProblemCodeAsync(badDelete));
        Assert.Equal(HttpStatusCode.OK, (await customer.Client.GetAsync("/api/v1/auth/me")).StatusCode);

        var badChange = await customer.PostJsonAsync(
            "/api/v1/auth/me/change-password",
            new { currentPassword = "Wrong!Passw0rd9", newPassword = "BrandNew!Pass9Word-Strong" });
        Assert.Equal(HttpStatusCode.BadRequest, badChange.StatusCode);
        Assert.Equal("password.current_invalid", await ReadProblemCodeAsync(badChange));

        var weakChange = await customer.PostJsonAsync(
            "/api/v1/auth/me/change-password",
            new { currentPassword = TestAuth.DefaultPassword, newPassword = "short" });
        Assert.Equal(HttpStatusCode.BadRequest, weakChange.StatusCode);

        // A valid change revokes every session and clears the caller's cookies.
        const string newPassword = "BrandNew!Pass9Word-Strong";
        var changed = await customer.PostJsonAsync(
            "/api/v1/auth/me/change-password",
            new { currentPassword = TestAuth.DefaultPassword, newPassword });
        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await customer.Client.GetAsync("/api/v1/auth/me")).StatusCode);

        // The old password no longer works; the new password + TOTP signs in again.
        using var fresh = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, await LoginAsync(fresh, customer.Email, TestAuth.DefaultPassword, customer.MfaCode()));
        Assert.Equal(HttpStatusCode.OK, await LoginAsync(fresh, customer.Email, newPassword, customer.MfaCode()));
        Assert.Equal(HttpStatusCode.OK, (await fresh.GetAsync("/api/v1/auth/me")).StatusCode);

        // Deletion disables the account and revokes sessions.
        var deleted = await PostJsonWithCsrfAsync(fresh, "/api/v1/auth/me/delete", new { password = newPassword });
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await fresh.GetAsync("/api/v1/auth/me")).StatusCode);
        using var afterDelete = _factory.CreateSecureClient();
        Assert.Equal(HttpStatusCode.Unauthorized, await LoginAsync(afterDelete, customer.Email, newPassword, customer.MfaCode()));

        // Sensitive self-service actions are audited with the real actor.
        using var scope = _factory.Services.CreateScope();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(
            Module: "Identity",
            ActorUserId: customer.UserId,
            PageSize: 200));
        Assert.Contains(events.Items, e => e.Action == "account.password.change" && e.Outcome == "failure");
        Assert.Contains(events.Items, e => e.Action == "account.password.change" && e.Outcome == "success");
        Assert.Contains(events.Items, e => e.Action == "account.delete" && e.Outcome == "success");
        Assert.Contains(events.Items, e => e.Action == "account.data.export" && e.Outcome == "success");
    }

    private static async Task<HttpStatusCode> LoginAsync(HttpClient client, string email, string password, string mfaCode)
    {
        var csrf = await client.GetFromJsonAsync<JsonElement>("/api/v1/auth/antiforgery");
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
        {
            Content = JsonContent.Create(new { email, password, mfaCode, device = "integration-test" }),
        };
        request.Headers.Add("X-CSRF-TOKEN", csrf.GetProperty("token").GetString());
        var response = await client.SendAsync(request);
        return response.StatusCode;
    }

    private static async Task<HttpResponseMessage> PostJsonWithCsrfAsync(HttpClient client, string path, object body)
    {
        var csrf = await client.GetFromJsonAsync<JsonElement>("/api/v1/auth/antiforgery");
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("X-CSRF-TOKEN", csrf.GetProperty("token").GetString());
        return await client.SendAsync(request);
    }

    private static async Task<Guid> CreateLeadAsync(TestAuth customer, string name, string email)
    {
        var response = await customer.PostJsonAsync("/api/v1/commerce/sales/purchase-requests", new
        {
            vehicleId = VehicleId,
            customerName = name,
            customerEmail = email,
            customerPhone = "+989121200001",
            note = "Phase 2 security test.",
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<JsonElement>();
        return created.GetProperty("id").GetGuid();
    }

    private static async Task AssignLeadAsync(TestAuth admin, Guid leadId, string assignedTo)
    {
        var response = await admin.PostJsonAsync(
            $"/api/v1/commerce/sales/leads/{leadId}/assign",
            new { assignedTo });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private static async Task<(Guid QuotationId, decimal Total)> CreateQuotationAsync(TestAuth staff, Guid leadId)
    {
        var response = await staff.PostJsonAsync($"/api/v1/commerce/sales/leads/{leadId}/quotations", new
        {
            trimName = "Verified trim",
            currency = "USD",
            basePrice = 120_000m,
            additionalPrice = 3_500m,
            tax = 2_500m,
            priceVerifiedBy = "spoofed",
            notes = "Price verified against human source; valid 14 days.",
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var quotation = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (quotation.GetProperty("id").GetGuid(), quotation.GetProperty("snapshot").GetProperty("total").GetDecimal());
    }

    private static object ConfirmFinanceBody(decimal amount, string bankReference, string? proofAssetId = null) => new
    {
        bankTransferReference = bankReference,
        amount,
        currency = "USD",
        paidAt = DateTimeOffset.UtcNow.AddMinutes(-5),
        proofAssetId,
        proofUrl = (string?)null,
        bankName = "Melli",
        senderName = "Ali Rezaei",
        notes = "Bank transfer verified by finance.",
    };

    private static async Task ConfirmFinanceAsync(TestAuth finance, Guid quotationId, decimal total, string bankReference)
    {
        var response = await finance.PostJsonAsync(
            $"/api/v1/commerce/sales/quotations/{quotationId}/confirm-finance",
            ConfirmFinanceBody(total, bankReference));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private static object DeliveryBody() => new
    {
        city = "Tehran",
        address = "12 Valiasr St",
        scheduledAt = DateTimeOffset.UtcNow.AddDays(5),
        notes = "Call before dispatch",
    };

    private static async Task<IReadOnlyList<Guid>> ReadIdsAsync(HttpClient client, string path)
    {
        var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.EnumerateArray().Select(item => item.GetProperty("id").GetGuid()).ToList();
    }

    private static void AssertSingleId(Guid expected, IReadOnlyList<Guid> actual)
    {
        Assert.Equal(expected, Assert.Single(actual));
    }

    private static async Task<IReadOnlyList<string>> ReadRolesAsync(VeloraApiFactory factory, Guid userId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var user = await db.Users.AsNoTracking().SingleAsync(u => u.Id == userId);
        return user.Roles.ToArray();
    }

    private static async Task<string?> ReadProblemCodeAsync(HttpResponseMessage response)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.TryGetProperty("code", out var code) ? code.GetString() : null;
    }

    private static string VehicleCsvRow(string vehicleId) => string.Join(',', new[]
    {
        vehicleId, "bmw", "BMW", "importmodel", "Import Model", "2026",
        "G99", "2026", "base", "Base",
        "Sedan", "Petrol", "8-speed", "AWD",
        "3.0L", "3000", "400", "500", "4.5", "250", "InStock", "", "Unverified", "", "",
    });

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

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
