using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SkiaSharp;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleMediaF5BApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleMediaF5BApiTests), "clean");

    [DatabaseFact]
    public async Task Processed_upload_exposes_variants_accent_blurhash_and_exif_stripped_flag()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var uploadResponse = await CatalogVehicleMediaApiTests.PostUploadAsync(
            auth, "bmw-m5-g90-2026", CatalogVehicleMediaApiTests.CreatePng(1000, 500), "car.png");
        Assert.Equal(HttpStatusCode.OK, uploadResponse.StatusCode);
        var upload = await uploadResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.NotNull(upload);

        var processResponse = await auth.PostJsonAsync(
            $"/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/{upload!.Id}/process", new { });
        Assert.Equal(HttpStatusCode.OK, processResponse.StatusCode);
        var processed = await processResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.NotNull(processed);
        Assert.Equal("Processed", processed!.Status);
        Assert.True(processed.ExifRemoved);
        Assert.False(string.IsNullOrWhiteSpace(processed.Blurhash));
        Assert.False(string.IsNullOrWhiteSpace(processed.AccentColor));
        Assert.Matches("^#[0-9A-F]{6}$", processed.AccentColor!);

        Assert.NotNull(processed.Variants);
        Assert.Equal(3, processed.Variants!.Count);
        Assert.Equal(320, processed.Variants["thumb"].Width);
        Assert.Equal(800, processed.Variants["card"].Width);
        Assert.Equal(1000, processed.Variants["hero"].Width);
        Assert.Equal(processed.File, processed.Variants["hero"].Src);

        foreach (var variant in processed.Variants.Values)
        {
            var served = await auth.Client.GetAsync(variant.Src);
            Assert.Equal(HttpStatusCode.OK, served.StatusCode);
            var bytes = await served.Content.ReadAsByteArrayAsync();
            Assert.True(bytes.Length > 12);
            Assert.Equal((byte)'R', bytes[0]);
            Assert.Equal((byte)'W', bytes[8]);
        }

        var detail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        var image = Assert.Single(detail!.Media, m => m.Src == processed.File);
        Assert.Equal(processed.AccentColor, image.AccentColor);
        Assert.Equal(processed.Blurhash, image.Blurhash);
        Assert.True(image.ExifRemoved);
        Assert.Equal(3, image.Variants!.Count);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}

[DatabaseReset]
public sealed class CatalogScheduledPublicationApiTests : IAsyncDisposable
{
    private const string VehicleId = "bmw-m5-g90-2026";
    private const string ChecklistPath = "/api/v1/catalog/vehicles/" + VehicleId + "/publication-checklist";

    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogScheduledPublicationApiTests));

    [DatabaseFact]
    public async Task Schedule_requires_if_match_rejects_past_and_can_be_cancelled()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var checklistResponse = await auth.Client.GetAsync(ChecklistPath);
        Assert.Equal(HttpStatusCode.OK, checklistResponse.StatusCode);
        var checklist = await checklistResponse.Content.ReadFromJsonAsync<VehiclePublicationChecklistDto>();
        var initialEtag = checklistResponse.Headers.ETag?.Tag;
        Assert.NotNull(checklist);
        Assert.NotNull(initialEtag);
        Assert.Equal(checklist!.Version, checklistVersion(initialEtag!));

        var submit = await PostAsync(auth, $"/api/v1/catalog/vehicles/{VehicleId}/submit-review", new { }, initialEtag);
        Assert.Equal(HttpStatusCode.NoContent, submit.StatusCode);

        var afterSubmitResponse = await auth.Client.GetAsync(ChecklistPath);
        var afterSubmit = await afterSubmitResponse.Content.ReadFromJsonAsync<VehiclePublicationChecklistDto>();
        var reviewEtag = afterSubmitResponse.Headers.ETag?.Tag;
        Assert.NotNull(reviewEtag);
        Assert.NotEqual(initialEtag, reviewEtag);

        var future = DateTimeOffset.UtcNow.AddHours(2);
        var missing = await PostAsync(auth, $"/api/v1/catalog/vehicles/{VehicleId}/schedule", new { scheduledAt = future }, null);
        Assert.Equal((HttpStatusCode)428, missing.StatusCode);

        var stale = await PostAsync(auth, $"/api/v1/catalog/vehicles/{VehicleId}/schedule", new { scheduledAt = future }, initialEtag);
        Assert.Equal(HttpStatusCode.PreconditionFailed, stale.StatusCode);

        var past = await PostAsync(
            auth,
            $"/api/v1/catalog/vehicles/{VehicleId}/schedule",
            new { scheduledAt = DateTimeOffset.UtcNow.AddMinutes(-5) },
            reviewEtag);
        Assert.Equal(HttpStatusCode.BadRequest, past.StatusCode);

        var scheduled = await PostAsync(
            auth, $"/api/v1/catalog/vehicles/{VehicleId}/schedule", new { scheduledAt = future }, reviewEtag);
        Assert.Equal(HttpStatusCode.NoContent, scheduled.StatusCode);

        var scheduledResponse = await auth.Client.GetAsync(ChecklistPath);
        var scheduledChecklist = await scheduledResponse.Content.ReadFromJsonAsync<VehiclePublicationChecklistDto>();
        Assert.NotNull(scheduledChecklist!.ScheduledPublishAt);
        Assert.Equal("InReview", scheduledChecklist.PublicationStatus);
        Assert.True(Math.Abs((scheduledChecklist.ScheduledPublishAt!.Value - future).TotalSeconds) < 1);
        var scheduledEtag = scheduledResponse.Headers.ETag?.Tag;
        Assert.NotNull(scheduledEtag);

        // Outbox row carries the delayed NextAttemptAt (F5B) instead of publishing immediately.
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var outbox = await db.OutboxMessages
                .Where(m => m.Module == "catalog" && m.Type == "VehiclePublishScheduled")
                .OrderByDescending(m => m.OccurredAt)
                .FirstAsync();
            Assert.NotNull(outbox.NextAttemptAt);
            Assert.True(Math.Abs((outbox.NextAttemptAt!.Value - future).TotalSeconds) < 1);
        }

        var cancelMissing = await PostAsync(
            auth, $"/api/v1/catalog/vehicles/{VehicleId}/schedule/cancel", new { }, null);
        Assert.Equal((HttpStatusCode)428, cancelMissing.StatusCode);

        var cancel = await PostAsync(
            auth, $"/api/v1/catalog/vehicles/{VehicleId}/schedule/cancel", new { }, scheduledEtag);
        Assert.Equal(HttpStatusCode.NoContent, cancel.StatusCode);

        var cancelledChecklist = await auth.Client.GetFromJsonAsync<VehiclePublicationChecklistDto>(ChecklistPath);
        Assert.Null(cancelledChecklist!.ScheduledPublishAt);
        Assert.Equal("InReview", cancelledChecklist.PublicationStatus);
    }

    [DatabaseFact]
    public async Task Due_outbox_handler_publishes_in_review_vehicle_and_ignores_cancelled_schedule()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var response = await auth.Client.GetAsync(ChecklistPath);
        var etag = response.Headers.ETag?.Tag;
        Assert.NotNull(etag);

        var submit = await PostAsync(auth, $"/api/v1/catalog/vehicles/{VehicleId}/submit-review", new { }, etag);
        Assert.Equal(HttpStatusCode.NoContent, submit.StatusCode);
        var afterSubmitResponse = await auth.Client.GetAsync(ChecklistPath);
        var reviewEtag = afterSubmitResponse.Headers.ETag?.Tag;
        var scheduledAt = DateTimeOffset.UtcNow.AddMinutes(30);

        var schedule = await PostAsync(
            auth, $"/api/v1/catalog/vehicles/{VehicleId}/schedule", new { scheduledAt }, reviewEtag);
        Assert.Equal(HttpStatusCode.NoContent, schedule.StatusCode);

        // A clock before the scheduled instant must not publish.
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var handler = new VehicleScheduledPublishOutboxHandler(db, new FixedClock(scheduledAt.AddSeconds(-60)));
            await handler.HandleAsync(Message(VehicleId));
        }

        var stillInReview = await auth.Client.GetFromJsonAsync<VehiclePublicationChecklistDto>(ChecklistPath);
        Assert.Equal("InReview", stillInReview!.PublicationStatus);
        Assert.NotNull(stillInReview.ScheduledPublishAt);

        // At/after the due instant the handler publishes and clears the schedule.
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var handler = new VehicleScheduledPublishOutboxHandler(db, new FixedClock(scheduledAt.AddSeconds(5)));
            await handler.HandleAsync(Message(VehicleId));

            var vehicle = await db.Vehicles.AsNoTracking().FirstAsync(v => v.Id == VehicleId);
            Assert.Equal(PublicationStatus.Published, vehicle.PublicationStatus);
            Assert.Null(vehicle.ScheduledPublishAt);
        }

        var publishedResponse = await auth.Client.GetAsync(ChecklistPath);
        var published = await publishedResponse.Content.ReadFromJsonAsync<VehiclePublicationChecklistDto>();
        Assert.Equal("Published", published!.PublicationStatus);
        Assert.Null(published.ScheduledPublishAt);
    }

    [DatabaseFact]
    public async Task Data_reviewer_cannot_schedule_publication()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.DataReviewer);
        var etag = (await auth.Client.GetAsync(ChecklistPath)).Headers.ETag?.Tag;

        var response = await PostAsync(
            auth,
            $"/api/v1/catalog/vehicles/{VehicleId}/schedule",
            new { scheduledAt = DateTimeOffset.UtcNow.AddHours(1) },
            etag);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static OutboxRelayItem Message(string vehicleId) => new(
        Guid.NewGuid(),
        "catalog",
        "VehiclePublishScheduled",
        $"{{\"vehicleId\":\"{vehicleId}\",\"scheduledAt\":\"{DateTimeOffset.UtcNow:O}\",\"occurredAt\":\"{DateTimeOffset.UtcNow:O}\"}}",
        DateTimeOffset.UtcNow,
        0,
        null,
        null);

    private static async Task<HttpResponseMessage> PostAsync(
        TestAuth auth,
        string path,
        object body,
        string? ifMatch)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, path)
        {
            Content = JsonContent.Create(body),
        };
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        request.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        if (ifMatch is not null)
        {
            request.Headers.TryAddWithoutValidation("If-Match", ifMatch);
        }

        return await auth.Client.SendAsync(request);
    }

    private static int checklistVersion(string etag)
    {
        var trimmed = etag.Trim('"');
        var index = trimmed.LastIndexOf('-');
        return int.Parse(trimmed[(index + 1)..], System.Globalization.CultureInfo.InvariantCulture);
    }

    private sealed class FixedClock(DateTimeOffset now) : IClock
    {
        public DateTimeOffset UtcNow => now;
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
