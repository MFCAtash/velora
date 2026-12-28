using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// End-to-end authorization contract for Catalog/Commerce/Inventory: CSRF on unsafe verbs,
/// authentication, RBAC, draft visibility, and server-controlled audit fields (no IDOR/overposting).
/// Requires a real PostgreSQL database (skipped otherwise).
/// </summary>
[DatabaseReset]
public sealed class AuthorizationApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(AuthorizationApiTests));

    private const string CsrfHeader = "X-CSRF-TOKEN";

    [DatabaseFact]
    public async Task Catalog_brand_create_without_csrf_is_rejected()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        // Authenticated but no X-CSRF-TOKEN: antiforgery must reject before the handler runs.
        var response = await auth.Client.PostAsJsonAsync(
            "/api/v1/catalog/brands",
            new { name = "No CSRF", slug = $"no-csrf-{Guid.NewGuid():N}"[..20], logoUrl = (string?)null });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Catalog_brand_create_without_auth_is_rejected()
    {
        using var client = _factory.CreateSecureClient();
        var response = await PostWithCsrfAsync(
            client,
            "/api/v1/catalog/brands",
            new { name = "Anonymous", slug = $"anon-{Guid.NewGuid():N}"[..20], logoUrl = (string?)null });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Commerce_price_without_csrf_is_rejected()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var response = await auth.Client.PostAsJsonAsync(
            $"/api/v1/commerce/listings/{Guid.NewGuid()}/price",
            PriceBody());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Commerce_price_without_auth_is_rejected()
    {
        using var client = _factory.CreateSecureClient();
        var response = await PostWithCsrfAsync(
            client,
            $"/api/v1/commerce/listings/{Guid.NewGuid()}/price",
            PriceBody());

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Inventory_reserve_without_csrf_is_rejected()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.InventoryManager);

        var response = await auth.Client.PostAsJsonAsync(
            "/api/v1/inventory/reservations",
            ReservationBody());

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Inventory_reserve_without_auth_is_rejected()
    {
        using var client = _factory.CreateSecureClient();
        var response = await PostWithCsrfAsync(client, "/api/v1/inventory/reservations", ReservationBody());

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Anonymous_cannot_read_a_draft_listing()
    {
        var listingId = await CreateDraftListingAsync();
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync($"/api/v1/commerce/listings/{listingId}");

        // 404 (not 403) so a draft's existence is not leaked.
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Staff_can_read_a_draft_listing()
    {
        var listingId = await CreateDraftListingAsync();
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await auth.Client.GetAsync($"/api/v1/commerce/listings/{listingId}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Customer_cannot_set_a_price()
    {
        var listingId = await CreateDraftListingAsync();
        await using var auth = await TestAuth.SignInAsync(_factory); // registered as Customer

        var response = await auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Finance_price_request_stages_a_proposal_and_the_body_cannot_overpost()
    {
        var listingId = await CreateDraftListingAsync();
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var response = await auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/price",
            PriceBody(verifiedBy: "Mallory"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var listing = await response.Content.ReadFromJsonAsync<ListingResponse>();

        Assert.NotNull(listing);
        Assert.Equal("Draft", listing!.Status);          // body `status = Active` ignored
        Assert.False(listing.Concept);                    // body `concept = true` ignored
        Assert.False(listing.LegalApproved);              // body `legalApproved = true` ignored
        Assert.Null(listing.LegalApprovedBy);
        // Two-person approval: the active price is still absent until a distinct approver signs off.
        Assert.Null(listing.Price);
        Assert.NotNull(listing.PendingPriceChange);
        Assert.Equal(1, listing.PendingPriceChange!.Revision);
        Assert.Equal(auth.Email, listing.PendingPriceChange.RequestedBy);
        Assert.True(listing.PendingPriceChange.ProposedPrice.Verified);
        Assert.Equal(auth.Email, listing.PendingPriceChange.ProposedPrice.VerifiedBy);
    }

    [DatabaseFact]
    public async Task Finance_cannot_publish_a_listing()
    {
        var listingId = await CreateDraftListingAsync();
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.Finance);

        var response = await auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/publish",
            new { });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [DatabaseFact]
    public async Task SalesManager_approval_uses_the_server_actor()
    {
        var listingId = await CreateDraftListingAsync();
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.SalesManager);

        var response = await auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/approve",
            new { approvedBy = "Mallory" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var listing = await response.Content.ReadFromJsonAsync<ListingResponse>();

        Assert.NotNull(listing);
        Assert.True(listing!.LegalApproved);
        Assert.Equal(auth.Email, listing.LegalApprovedBy);
    }

    [DatabaseFact]
    public async Task SalesAgent_cannot_approve_legal()
    {
        var listingId = await CreateDraftListingAsync();
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.SalesAgent);

        var response = await auth.PostJsonAsync(
            $"/api/v1/commerce/listings/{listingId}/approve",
            new { approvedBy = "Mallory" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [DatabaseFact]
    public async Task Price_book_is_staff_only()
    {
        using var anonymous = _factory.CreateSecureClient();
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await anonymous.GetAsync("/api/v1/commerce/price-book")).StatusCode);

        await using var customer = await TestAuth.SignInAsync(_factory);
        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await customer.Client.GetAsync("/api/v1/commerce/price-book")).StatusCode);

        await using var finance = await TestAuth.SignInAsync(_factory, Roles.Finance);
        Assert.Equal(
            HttpStatusCode.OK,
            (await finance.Client.GetAsync("/api/v1/commerce/price-book")).StatusCode);
    }

    private static object PriceBody(string verifiedBy = "Mallory") => new
    {
        basePrice = 100_000m,
        marketPrice = 110_000m,
        estimatedLandedPrice = 120_000m,
        finalPriceUsd = 120_000m,
        currency = "USD",
        source = "integration-test",
        updatedAt = DateTimeOffset.UtcNow,
        isEstimated = false,
        sellable = true,
        verifiedBy,
        // Fields that are NOT part of SetListingPriceCommand: must be ignored.
        status = "Active",
        legalApproved = true,
        legalApprovedBy = "Mallory",
        concept = true,
        id = Guid.NewGuid(),
    };

    private static object ReservationBody() => new
    {
        stockItemId = Guid.NewGuid(),
        vehicleId = $"test-{Guid.NewGuid():N}",
        kind = "Soft",
        idempotencyKey = Guid.NewGuid().ToString("N"),
        ttlSeconds = 60,
    };

    private static async Task<HttpResponseMessage> PostWithCsrfAsync(
        HttpClient client,
        string path,
        object body)
    {
        var csrf = await client.GetFromJsonAsync<CsrfToken>("/api/v1/auth/antiforgery");
        Assert.NotNull(csrf);

        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add(CsrfHeader, csrf!.Token);
        return await client.SendAsync(request);
    }

    private async Task<Guid> CreateDraftListingAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        var created = Listing.Create($"test-{Guid.NewGuid():N}", ListingType.Sale, "USD", ["US"], clock);
        Assert.True(created.IsSuccess, created.Error?.Message);

        db.Listings.Add(created.Value);
        await db.SaveChangesAsync();
        return created.Value.Id;
    }

    private sealed record CsrfToken(string Token, string HeaderName);

    private sealed record ListingResponse(
        string Status,
        bool Concept,
        bool LegalApproved,
        string? LegalApprovedBy,
        PriceResponse? Price,
        PendingPriceChangeResponse? PendingPriceChange);

    private sealed record PendingPriceChangeResponse(
        Guid Id,
        int Revision,
        string RequestedBy,
        PriceResponse ProposedPrice);

    private sealed record PriceResponse(bool Verified, string? VerifiedBy);

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
