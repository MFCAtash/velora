using System.Net;
using System.Net.Http.Json;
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
        using var client = _factory.CreateSecureClient();

        var checklist = await client.GetFromJsonAsync<VehiclePublicationChecklistDto>(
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
        using var client = _factory.CreateSecureClient();

        var response = await client.GetAsync("/api/v1/catalog/vehicles/no-such-vehicle/publication-checklist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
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
