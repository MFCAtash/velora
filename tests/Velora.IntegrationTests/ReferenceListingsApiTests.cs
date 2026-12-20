using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// The reference storefront contract: the seeded listings are publicly visible as
/// reference offerings (with an unverified price) but are never sellable, and draft
/// rows stay hidden. Requires a real PostgreSQL database (skipped otherwise).
/// </summary>
[DatabaseReset]
public sealed class ReferenceListingsApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(ReferenceListingsApiTests));

    [DatabaseFact]
    public async Task Seeded_listings_are_published_as_public_reference_offerings()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();

        var referenceCount = await db.Listings.CountAsync(listing => listing.Status == ListingStatus.Reference);
        var draftCount = await db.Listings.CountAsync(listing => listing.Status == ListingStatus.Draft);

        Assert.Equal(29, referenceCount);
        Assert.Equal(0, draftCount);
    }

    [DatabaseFact]
    public async Task Anonymous_can_list_and_read_reference_listings_but_not_buy_them()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
        var sample = await db.Listings
            .Where(listing => listing.Status == ListingStatus.Reference)
            .Select(listing => new { listing.Reference, listing.VehicleId })
            .FirstAsync();

        using var client = _factory.CreateSecureClient();

        var page = await client.GetFromJsonAsync<PagedResult<ListingDto>>("/api/v1/commerce/listings");

        Assert.NotNull(page);
        Assert.Equal(29, page!.TotalCount);
        Assert.All(page.Items, item => Assert.Equal(nameof(ListingStatus.Reference), item.Status));
        Assert.All(page.Items, item => Assert.False(item.Sellable));

        Assert.Equal(
            HttpStatusCode.OK,
            (await client.GetAsync($"/api/v1/commerce/listings/by-reference/{sample.Reference}")).StatusCode);
        Assert.Equal(
            HttpStatusCode.OK,
            (await client.GetAsync($"/api/v1/commerce/listings/by-vehicle/{sample.VehicleId}")).StatusCode);
    }

    [DatabaseFact]
    public async Task Public_list_detail_and_sitemap_hide_listings_without_an_image()
    {
        Guid listingId;
        string reference;
        string vehicleId;

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
            var listing = await db.Listings
                .Include(entry => entry.Images)
                .Where(entry => entry.Status == ListingStatus.Reference)
                .OrderBy(entry => entry.Reference)
                .FirstAsync();
            listingId = listing.Id;
            reference = listing.Reference;
            vehicleId = listing.VehicleId;
            db.ListingImages.RemoveRange(listing.Images);
            await db.SaveChangesAsync();
        }

        using var anonymous = _factory.CreateSecureClient();

        var page = await anonymous.GetFromJsonAsync<PagedResult<ListingDto>>(
            "/api/v1/commerce/listings?page=1&pageSize=100");
        Assert.NotNull(page);
        Assert.Equal(28, page!.TotalCount);
        Assert.DoesNotContain(page.Items, item => item.Reference == reference);

        Assert.Equal(
            HttpStatusCode.NotFound,
            (await anonymous.GetAsync($"/api/v1/commerce/listings/{listingId}")).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await anonymous.GetAsync($"/api/v1/commerce/listings/by-reference/{reference}")).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound,
            (await anonymous.GetAsync($"/api/v1/commerce/listings/by-vehicle/{vehicleId}")).StatusCode);

        var sitemap = await anonymous.GetStringAsync("/api/v1/catalog/seo/sitemap.xml?lang=fa");
        Assert.DoesNotContain($"/listings/{reference}", sitemap, StringComparison.Ordinal);

        // Staff keep visibility into the incomplete listing so media can be attached.
        await using var staff = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var staffPage = await staff.Client.GetFromJsonAsync<PagedResult<ListingDto>>(
            "/api/v1/commerce/listings?page=1&pageSize=100");
        Assert.NotNull(staffPage);
        Assert.Equal(29, staffPage!.TotalCount);
        Assert.Contains(staffPage.Items, item => item.Reference == reference);
    }

    [DatabaseFact]
    public async Task Anonymous_cannot_filter_reference_listings_down_to_drafts()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/commerce/listings?status=draft");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
