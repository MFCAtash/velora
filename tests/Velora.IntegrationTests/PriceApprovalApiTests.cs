using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Wave 1.4 price-change security contract: fresh MFA step-up on request/approve/reject,
/// two-person approval by a distinct Finance/Admin user, stale-revision conflicts, and a
/// price book that only grows when a proposal is actually approved.
/// </summary>
[DatabaseReset]
public sealed class PriceApprovalApiTests : IAsyncDisposable
{
    private readonly MutableTimeProvider _clock = new(DateTimeOffset.UtcNow);
    private readonly VeloraApiFactory _factory;

    public PriceApprovalApiTests()
    {
        _factory = VeloraApiFactory.CreateWithTimeProvider(typeof(PriceApprovalApiTests), _clock);
    }

    [DatabaseFact]
    public async Task Price_request_requires_step_up_and_a_distinct_approver()
    {
        await using var financeA = await TestAuth.SignInAsync(_factory, Roles.Finance);
        await using var financeB = await TestAuth.SignInAsync(_factory, Roles.Finance);
        var (listingId, vehicleId) = await CreateDraftListingAsync(_factory);

        // A staged proposal does not change the active price or the price book.
        var request = await financeA.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody(100_000m, verifiedBy: "Mallory", requestedBy: "Mallory"));
        Assert.Equal(HttpStatusCode.OK, request.StatusCode);
        var staged = await request.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(JsonValueKind.Null, staged.GetProperty("price").ValueKind);
        var pending = staged.GetProperty("pendingPriceChange");
        var changeId = pending.GetProperty("id").GetGuid();
        Assert.Equal(1, pending.GetProperty("revision").GetInt32());
        Assert.Equal(financeA.Email, pending.GetProperty("requestedBy").GetString());
        var proposed = pending.GetProperty("proposedPrice");
        Assert.True(proposed.GetProperty("verified").GetBoolean());
        Assert.Equal(financeA.Email, proposed.GetProperty("verifiedBy").GetString());
        Assert.Equal(0, (await ReadPriceBookAsync(financeA, vehicleId)).GetArrayLength());

        // The requester cannot approve their own proposal (two-person rule).
        var selfApprove = await ApproveAsync(financeA, listingId, changeId, revision: 1, approvedBy: "Mallory");
        Assert.Equal(HttpStatusCode.Forbidden, selfApprove.StatusCode);
        Assert.Equal("listing.price_change.two_person_required", await ReadProblemCodeAsync(selfApprove));
        var stillStaged = await ReadListingAsync(financeA, listingId);
        Assert.Equal(JsonValueKind.Null, stillStaged.GetProperty("price").ValueKind);
        Assert.Equal(changeId, stillStaged.GetProperty("pendingPriceChange").GetProperty("id").GetGuid());
        Assert.Equal(0, (await ReadPriceBookAsync(financeA, vehicleId)).GetArrayLength());

        // Approving a stale revision is a conflict and leaves the proposal untouched.
        var staleRevision = await ApproveAsync(financeB, listingId, changeId, revision: 2, approvedBy: "Mallory");
        Assert.Equal(HttpStatusCode.Conflict, staleRevision.StatusCode);
        Assert.Equal("listing.price_change.stale", await ReadProblemCodeAsync(staleRevision));

        // A distinct Finance user with fresh step-up applies the proposal exactly once.
        var approved = await ApproveAsync(financeB, listingId, changeId, revision: 1, approvedBy: "Mallory");
        Assert.Equal(HttpStatusCode.OK, approved.StatusCode);
        var afterApproval = await approved.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(JsonValueKind.Null, afterApproval.GetProperty("pendingPriceChange").ValueKind);
        var price = afterApproval.GetProperty("price");
        Assert.True(price.GetProperty("verified").GetBoolean());
        Assert.Equal(financeA.Email, price.GetProperty("verifiedBy").GetString()); // requester, never the body/approver
        Assert.Equal(100_000m, price.GetProperty("basePrice").GetDecimal());
        var priceBook = await ReadPriceBookAsync(financeA, vehicleId);
        var entry = Assert.Single(priceBook.EnumerateArray());
        Assert.Equal(100_000m, entry.GetProperty("basePrice").GetDecimal());
        Assert.Equal(financeA.Email, entry.GetProperty("verifiedBy").GetString());

        // After 15 minutes the cookie is still valid but step-up is stale for the price request.
        _clock.Advance(TimeSpan.FromMinutes(16));
        var staleRequest = await financeB.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody(105_000m));
        Assert.Equal(HttpStatusCode.Forbidden, staleRequest.StatusCode);

        var stepUp = await financeB.PostJsonAsync("/api/v1/auth/step-up", new
        {
            password = TestAuth.DefaultPassword,
            mfaCode = financeB.MfaCode(),
        });
        Assert.Equal(HttpStatusCode.NoContent, stepUp.StatusCode);
        var freshRequest = await financeB.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody(105_000m));
        Assert.Equal(HttpStatusCode.OK, freshRequest.StatusCode);
        var secondPending = (await freshRequest.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("pendingPriceChange");
        var secondChangeId = secondPending.GetProperty("id").GetGuid();
        Assert.Equal(1, secondPending.GetProperty("revision").GetInt32());
        Assert.Equal(financeB.Email, secondPending.GetProperty("requestedBy").GetString());
        Assert.Equal(100_000m, (await ReadListingAsync(financeA, listingId)).GetProperty("price").GetProperty("basePrice").GetDecimal());

        // Approval also requires fresh step-up; an Admin can supply the second pair of eyes.
        // Signing in now keeps the 30-minute auth cookie valid while the step-up window lapses.
        await using var admin = await TestAuth.SignInAsync(_factory, Roles.Admin);
        _clock.Advance(TimeSpan.FromMinutes(16));
        var staleApprove = await ApproveAsync(admin, listingId, secondChangeId, revision: 1);
        Assert.Equal(HttpStatusCode.Forbidden, staleApprove.StatusCode);
        var adminStepUp = await admin.PostJsonAsync("/api/v1/auth/step-up", new
        {
            password = TestAuth.DefaultPassword,
            mfaCode = admin.MfaCode(),
        });
        Assert.Equal(HttpStatusCode.NoContent, adminStepUp.StatusCode);
        var finalApproval = await ApproveAsync(admin, listingId, secondChangeId, revision: 1);
        Assert.Equal(HttpStatusCode.OK, finalApproval.StatusCode);
        var finalListing = await finalApproval.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(105_000m, finalListing.GetProperty("price").GetProperty("basePrice").GetDecimal());
        Assert.Equal(2, (await ReadPriceBookAsync(financeA, vehicleId)).GetArrayLength());

        // The automatic audit trail captures the approved proposal deletion with the real approver.
        using var scope = _factory.Services.CreateScope();
        var audit = scope.ServiceProvider.GetRequiredService<IAuditQuery>();
        var events = await audit.SearchAsync(new AuditQuery(
            Module: "Commerce",
            Resource: nameof(ListingPriceChange),
            PageSize: 100));
        Assert.Contains(events.Items, item =>
            item.Action == "delete"
            && item.ResourceId == secondChangeId.ToString()
            && item.ActorUserId == admin.UserId);
    }

    [DatabaseFact]
    public async Task Superseded_revisions_conflict_and_reject_requires_step_up_without_touching_price()
    {
        await using var financeA = await TestAuth.SignInAsync(_factory, Roles.Finance);
        await using var financeB = await TestAuth.SignInAsync(_factory, Roles.Finance);
        var (listingId, vehicleId) = await CreateDraftListingAsync(_factory);

        var first = await financeA.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody(100_000m));
        var firstPending = (await first.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("pendingPriceChange");
        var changeId = firstPending.GetProperty("id").GetGuid();

        // A second Finance user supersedes the pending proposal; the revision number advances.
        var second = await financeB.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody(104_000m));
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var secondPending = (await second.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("pendingPriceChange");
        Assert.Equal(changeId, secondPending.GetProperty("id").GetGuid());
        Assert.Equal(2, secondPending.GetProperty("revision").GetInt32());
        Assert.Equal(financeB.Email, secondPending.GetProperty("requestedBy").GetString());
        Assert.Equal(104_000m, secondPending.GetProperty("proposedPrice").GetProperty("basePrice").GetDecimal());

        // Revision 1 is stale even for a distinct approver; no price is applied.
        var stale = await ApproveAsync(financeA, listingId, changeId, revision: 1);
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
        Assert.Equal("listing.price_change.stale", await ReadProblemCodeAsync(stale));
        Assert.Equal(JsonValueKind.Null, (await ReadListingAsync(financeA, listingId)).GetProperty("price").ValueKind);

        // The current requester still cannot approve their own revision.
        var selfApprove = await ApproveAsync(financeB, listingId, changeId, revision: 2);
        Assert.Equal(HttpStatusCode.Forbidden, selfApprove.StatusCode);
        Assert.Equal("listing.price_change.two_person_required", await ReadProblemCodeAsync(selfApprove));

        // Stale step-up also blocks rejection until re-authentication.
        _clock.Advance(TimeSpan.FromMinutes(16));
        var staleReject = await RejectAsync(financeA, listingId, changeId, revision: 2, reason: "stale window");
        Assert.Equal(HttpStatusCode.Forbidden, staleReject.StatusCode);
        var stepUp = await financeA.PostJsonAsync("/api/v1/auth/step-up", new
        {
            password = TestAuth.DefaultPassword,
            mfaCode = financeA.MfaCode(),
        });
        Assert.Equal(HttpStatusCode.NoContent, stepUp.StatusCode);

        var rejected = await RejectAsync(financeA, listingId, changeId, revision: 2, reason: "price source needs review");
        Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);
        var afterReject = await rejected.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(JsonValueKind.Null, afterReject.GetProperty("price").ValueKind);
        Assert.Equal(JsonValueKind.Null, afterReject.GetProperty("pendingPriceChange").ValueKind);
        Assert.Equal(0, (await ReadPriceBookAsync(financeA, vehicleId)).GetArrayLength());

        var approveAfterReject = await ApproveAsync(financeA, listingId, changeId, revision: 2);
        Assert.Equal(HttpStatusCode.Conflict, approveAfterReject.StatusCode);
        Assert.Equal("listing.price_change.none", await ReadProblemCodeAsync(approveAfterReject));
    }

    private static async Task<(Guid ListingId, string VehicleId)> CreateDraftListingAsync(VeloraApiFactory factory)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();
        var vehicleId = $"test-{Guid.NewGuid():N}";
        var created = Listing.Create(vehicleId, ListingType.Sale, "USD", ["US"], clock);
        Assert.True(created.IsSuccess, created.Error?.Message);
        db.Listings.Add(created.Value);
        await db.SaveChangesAsync();
        return (created.Value.Id, vehicleId);
    }

    private static object PriceBody(decimal basePrice, string? verifiedBy = "Mallory", string? requestedBy = null) => new
    {
        basePrice,
        marketPrice = basePrice + 10_000m,
        estimatedLandedPrice = basePrice + 20_000m,
        finalPriceUsd = basePrice + 20_000m,
        currency = "USD",
        source = "integration-test",
        updatedAt = DateTimeOffset.UtcNow,
        isEstimated = false,
        sellable = true,
        verifiedBy,
        requestedBy,
    };

    private static Task<HttpResponseMessage> ApproveAsync(
        TestAuth auth,
        Guid listingId,
        Guid changeId,
        int revision,
        string? approvedBy = null) =>
        auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price/approve",
            new { changeId, revision, approvedBy });

    private static Task<HttpResponseMessage> RejectAsync(
        TestAuth auth,
        Guid listingId,
        Guid changeId,
        int revision,
        string? reason = null) =>
        auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price/reject",
            new { changeId, revision, reason, rejectedBy = "Mallory" });

    private static async Task<JsonElement> ReadListingAsync(TestAuth auth, Guid listingId)
    {
        var response = await auth.Client.GetAsync($"/api/v1/commerce/listings/{listingId}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement> ReadPriceBookAsync(TestAuth auth, string vehicleId)
    {
        var response = await auth.Client.GetAsync(
            $"/api/v1/commerce/price-book?vehicleId={Uri.EscapeDataString(vehicleId)}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<string?> ReadProblemCodeAsync(HttpResponseMessage response)
    {
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.TryGetProperty("code", out var code) ? code.GetString() : null;
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
