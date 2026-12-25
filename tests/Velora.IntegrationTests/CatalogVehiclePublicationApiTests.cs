using System.Net;
using System.Net.Http.Json;
using Velora.BuildingBlocks.Application;
using Velora.Catalog.Application.Vehicles;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehiclePublicationApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehiclePublicationApiTests));

    [DatabaseFact]
    public async Task Checklist_reports_blockers_and_honest_warnings()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var checklist = await auth.Client.GetFromJsonAsync<VehiclePublicationChecklistDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publication-checklist");

        Assert.NotNull(checklist);
        Assert.Equal("Draft", checklist!.PublicationStatus);
        Assert.True(checklist.CanPublish);

        var taxonomy = Assert.Single(checklist.Items, item => item.Code == "taxonomy_linked");
        Assert.True(taxonomy.IsBlocker);
        Assert.True(taxonomy.Satisfied);

        var specs = Assert.Single(checklist.Items, item => item.Code == "specifications_present");
        Assert.True(specs.IsBlocker);
        Assert.True(specs.Satisfied);

        var verifiedSpecs = Assert.Single(checklist.Items, item => item.Code == "specifications_verified");
        Assert.False(verifiedSpecs.IsBlocker);
        Assert.False(verifiedSpecs.Satisfied);

        var verifiedMedia = Assert.Single(checklist.Items, item => item.Code == "media_verified");
        Assert.False(verifiedMedia.Satisfied);
    }

    [DatabaseFact]
    public async Task Checklist_404s_for_unknown_vehicle()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await auth.Client.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/publication-checklist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task Anonymous_and_customer_cannot_read_publication_checklist_or_queue()
    {
        using (var anonymous = _factory.CreateSecureClient())
        {
            var checklist = await anonymous.GetAsync("/api/v1/catalog/vehicles/bmw-m5-g90-2026/publication-checklist");
            Assert.Equal(HttpStatusCode.Unauthorized, checklist.StatusCode);

            var queue = await anonymous.GetAsync("/api/v1/catalog/vehicles/publication-queue");
            Assert.Equal(HttpStatusCode.Unauthorized, queue.StatusCode);
        }

        await using var customer = await TestAuth.SignInAsync(_factory);
        var customerChecklist = await customer.Client.GetAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publication-checklist");
        Assert.Equal(HttpStatusCode.Forbidden, customerChecklist.StatusCode);

        var customerQueue = await customer.Client.GetAsync("/api/v1/catalog/vehicles/publication-queue");
        Assert.Equal(HttpStatusCode.Forbidden, customerQueue.StatusCode);

        // Staff without Catalog:read (Support) are refused too; this is not merely "any staff role".
        await using var support = await TestAuth.SignInAsync(_factory, Roles.Support);
        var supportQueue = await support.Client.GetAsync("/api/v1/catalog/vehicles/publication-queue");
        Assert.Equal(HttpStatusCode.Forbidden, supportQueue.StatusCode);
    }

    [DatabaseFact]
    public async Task Publication_queue_matches_checklist_rules_for_staff()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var queue = await auth.Client.GetFromJsonAsync<PagedResult<VehiclePublicationQueueItemDto>>(
            "/api/v1/catalog/vehicles/publication-queue?page=1&pageSize=100");

        Assert.NotNull(queue);
        Assert.Equal(29, queue!.TotalCount);
        Assert.Equal(29, queue.Items.Count);

        var bmw = Assert.Single(queue.Items, item => item.Id == "bmw-m5-g90-2026");
        Assert.Equal("Draft", bmw.PublicationStatus);
        Assert.True(bmw.CanPublish);
        Assert.Equal(0, bmw.BlockerCount);
        Assert.Empty(bmw.UnsatisfiedBlockers);

        var checklist = await auth.Client.GetFromJsonAsync<VehiclePublicationChecklistDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publication-checklist");
        Assert.NotNull(checklist);
        Assert.Equal(checklist!.CanPublish, bmw.CanPublish);
        Assert.Equal(checklist.Items.Count(item => item.IsBlocker && !item.Satisfied), bmw.BlockerCount);
        Assert.Equal(checklist.Items.Count(item => !item.IsBlocker && !item.Satisfied), bmw.WarningCount);
    }

    [DatabaseFact]
    public async Task Publish_requires_review_first_then_succeeds_and_archive_is_terminal()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var publishFromDraft = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publish", new { });
        Assert.Equal(HttpStatusCode.BadRequest, publishFromDraft.StatusCode);

        var submit = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/submit-review", new { });
        Assert.Equal(HttpStatusCode.NoContent, submit.StatusCode);

        var publish = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publish", new { });
        Assert.Equal(HttpStatusCode.NoContent, publish.StatusCode);

        var detail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.NotNull(detail);
        Assert.Equal("Published", detail!.Card.PublicationStatus);

        var archive = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/archive", new { });
        Assert.Equal(HttpStatusCode.NoContent, archive.StatusCode);

        var archived = await auth.Client.GetAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.Equal(HttpStatusCode.NotFound, archived.StatusCode);

        // Staff still see the terminal state through the unfiltered checklist read.
        var archivedChecklist = await auth.Client.GetFromJsonAsync<VehiclePublicationChecklistDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publication-checklist");
        Assert.Equal("Archived", archivedChecklist!.PublicationStatus);

        var resubmit = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/submit-review", new { });
        Assert.Equal(HttpStatusCode.BadRequest, resubmit.StatusCode);
    }

    [DatabaseFact]
    public async Task DataReviewer_can_submit_and_reject_but_cannot_publish()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.DataReviewer);

        var submit = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/submit-review", new { });
        Assert.Equal(HttpStatusCode.NoContent, submit.StatusCode);

        var publish = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publish", new { });
        Assert.Equal(HttpStatusCode.Forbidden, publish.StatusCode);

        var reject = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/reject", new { });
        Assert.Equal(HttpStatusCode.NoContent, reject.StatusCode);

        var checklist = await auth.Client.GetFromJsonAsync<VehiclePublicationChecklistDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/publication-checklist");
        Assert.Equal("Rejected", checklist!.PublicationStatus);
    }

    [DatabaseFact]
    public async Task Anonymous_cannot_submit_for_review()
    {
        using var client = _factory.CreateSecureClient();

        var response = await client.PostAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/submit-review", null);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
