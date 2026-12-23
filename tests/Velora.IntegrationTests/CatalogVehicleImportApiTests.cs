using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleImportApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleImportApiTests));

    private static readonly string Header = string.Join(',', VehicleCsvParser.RequiredHeaders
        .Concat(VehicleCsvParser.OptionalHeaders));

    [DatabaseFact]
    public async Task Preview_reports_diff_and_errors_without_writing()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await PostCsvAsync(auth,
            Header + "\n" +
            Row("test-import-car-2026", powerHp: "400") + "\n" +
            Row("bad-brand-car-2026", brandSlug: "unknownbrand") + "\n" +
            Row("bad-year-car-2026", modelYear: "abc"));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var preview = await response.Content.ReadFromJsonAsync<VehicleImportPreviewDto>();
        Assert.NotNull(preview);
        Assert.Equal(3, preview!.TotalRows);
        Assert.Equal(1, preview.InsertCount);
        Assert.Equal(2, preview.ErrorCount);
        Assert.Equal("Validated", preview.Status);
        Assert.Contains(preview.Rows, r => r.VehicleId == "test-import-car-2026" && r.Action == "insert");
        Assert.Contains(preview.Rows, r => r.Action == "error" && r.Errors.Any(e => e.Contains("does not exist")));
        Assert.Contains(preview.Rows, r => r.Action == "error" && r.Errors.Any(e => e.Contains("model_year")));

        var missing = await _factory.CreateSecureClient()
            .GetAsync("/api/v1/catalog/vehicles/test-import-car-2026");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }

    [DatabaseFact]
    public async Task Apply_then_unchanged_preview_then_update_and_rollbacks()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        using var client = _factory.CreateSecureClient();

        var preview = await PreviewAsync(auth, Header + "\n" + Row("test-import-car-2026", powerHp: "400"));
        Assert.Equal(1, preview.InsertCount);

        var applied = await PostActionAsync(auth, preview.BatchId, "apply");
        Assert.Equal(HttpStatusCode.OK, applied.StatusCode);
        var appliedPreview = await applied.Content.ReadFromJsonAsync<VehicleImportPreviewDto>();
        Assert.Equal("Applied", appliedPreview!.Status);

        // CSV never carries media, so the unchanged check runs before a cover is attached.
        var unchangedPreview = await PreviewAsync(auth, Header + "\n" + Row("test-import-car-2026", powerHp: "400"));
        Assert.Equal(1, unchangedPreview.UnchangedCount);
        Assert.Equal(0, unchangedPreview.UpdateCount);

        // CSV never carries media and a CSV apply replaces the vehicle's media with the
        // snapshot's (empty) list, so field assertions read the stored vehicle directly.
        var updatePreview = await PreviewAsync(auth, Header + "\n" + Row("test-import-car-2026", powerHp: "450"));
        Assert.Equal(1, updatePreview.UpdateCount);
        Assert.Contains(updatePreview.Rows[0].ChangedFields, f => f == "PowerHp");

        var updateApplied = await PostActionAsync(auth, updatePreview.BatchId, "apply");
        Assert.Equal(HttpStatusCode.OK, updateApplied.StatusCode);
        Assert.Equal(450, await ReadStoredPowerHpAsync("test-import-car-2026"));

        var rolledBack = await PostActionAsync(auth, updatePreview.BatchId, "rollback");
        Assert.Equal(HttpStatusCode.OK, rolledBack.StatusCode);
        Assert.Equal(400, await ReadStoredPowerHpAsync("test-import-car-2026"));

        // Public detail/specification reads only expose vehicles with a usable cover image
        // (ADR-027 media visibility); the CSV import itself never attaches media.
        await AttachCoverImageAsync("test-import-car-2026");

        var detail = await client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/test-import-car-2026");
        Assert.Equal(400, detail!.Card.PowerHp);

        var specs = await client.GetFromJsonAsync<IReadOnlyList<VehicleSpecificationDto>>(
            "/api/v1/catalog/vehicles/test-import-car-2026/specifications");
        Assert.Contains(specs!, s => s.DefinitionCode == "performance.power_hp" && s.NumericValue == 400m);

        var insertRolledBack = await PostActionAsync(auth, preview.BatchId, "rollback");
        Assert.Equal(HttpStatusCode.OK, insertRolledBack.StatusCode);
        var gone = await client.GetAsync("/api/v1/catalog/vehicles/test-import-car-2026");
        Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
    }

    [DatabaseFact]
    public async Task Invalid_header_returns_problem()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await PostCsvAsync(auth, "vehicle_id,brand_slug\ncar-1,bmw");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task DataReviewer_cannot_rollback()
    {
        await using var editor = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var preview = await PreviewAsync(editor, Header + "\n" + Row("test-import-car-2026", powerHp: "400"));
        var applied = await PostActionAsync(editor, preview.BatchId, "apply");
        Assert.Equal(HttpStatusCode.OK, applied.StatusCode);

        await using var reviewer = await TestAuth.SignInAsync(_factory, Roles.DataReviewer);
        var rollback = await PostActionAsync(reviewer, preview.BatchId, "rollback");
        Assert.Equal(HttpStatusCode.Forbidden, rollback.StatusCode);
    }

    private async Task<int?> ReadStoredPowerHpAsync(string vehicleId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        return await db.Vehicles.AsNoTracking()
            .Where(v => v.Id == vehicleId)
            .Select(v => v.PowerHp)
            .FirstOrDefaultAsync();
    }

    private async Task AttachCoverImageAsync(string vehicleId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        db.VehicleMedia.Add(new VehicleMedia(
            vehicleId,
            "image",
            "front",
            $"/media/{vehicleId}/cover.webp",
            "Cover",
            null,
            null,
            null,
            verified: false,
            verifiedBy: null));
        await db.SaveChangesAsync();
    }

    private static string Row(
        string vehicleId,
        string powerHp = "400",
        string brandSlug = "bmw",
        string modelYear = "2026")
    {
        var fields = new[]
        {
            vehicleId, brandSlug, "BMW", "importmodel", "Import Model", modelYear,
            "G99", "2026", "base", "Base",
            "Sedan", "Petrol", "8-speed", "AWD",
            "3.0L", "3000", powerHp, "500", "4.5", "250", "InStock", "", "Unverified", "", "",
        };
        return string.Join(',', fields);
    }

    private static async Task<VehicleImportPreviewDto> PreviewAsync(TestAuth auth, string csv)
    {
        var response = await PostCsvAsync(auth, csv);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var preview = await response.Content.ReadFromJsonAsync<VehicleImportPreviewDto>();
        Assert.NotNull(preview);
        return preview!;
    }

    private static async Task<HttpResponseMessage> PostCsvAsync(TestAuth auth, string csv)
    {
        var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(System.Text.Encoding.UTF8.GetBytes(csv));
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("text/csv");
        content.Add(fileContent, "file", "vehicles.csv");

        var request = new HttpRequestMessage(HttpMethod.Post, "/api/v1/catalog/vehicle-imports")
        {
            Content = content,
        };
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        request.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        return await auth.Client.SendAsync(request);
    }

    private static async Task<HttpResponseMessage> PostActionAsync(TestAuth auth, Guid batchId, string action) =>
        await auth.PostJsonAsync($"/api/v1/catalog/vehicle-imports/{batchId}/{action}", new { });

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
