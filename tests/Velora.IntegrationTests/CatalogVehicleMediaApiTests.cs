using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SkiaSharp;
using Velora.Catalog.Application.Vehicles;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleMediaApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleMediaApiTests), "clean");

    [DatabaseFact]
    public async Task Upload_quarantines_then_clean_scan_processes_and_serves_webp()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var uploadResponse = await PostUploadAsync(auth, "bmw-m5-g90-2026", CreatePng(800, 450), "car.png");
        Assert.Equal(HttpStatusCode.OK, uploadResponse.StatusCode);

        var upload = await uploadResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.NotNull(upload);
        Assert.Equal("Quarantined", upload!.Status);
        Assert.Equal(800, upload.Width);
        Assert.StartsWith("/media/quarantine/", upload.File);

        var beforeDetail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.DoesNotContain(beforeDetail!.Media, media => media.Src.Contains("quarantine", StringComparison.Ordinal));

        var processResponse = await auth.PostJsonAsync(
            $"/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/{upload.Id}/process", new { });
        Assert.Equal(HttpStatusCode.OK, processResponse.StatusCode);

        var processed = await processResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.Equal("Processed", processed!.Status);
        Assert.StartsWith("/media/processed/", processed.File);
        Assert.EndsWith(".webp", processed.File);

        var afterDetail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.Contains(afterDetail!.Media, media => media.Src == processed.File);

        var served = await auth.Client.GetAsync(processed.File);
        Assert.Equal(HttpStatusCode.OK, served.StatusCode);
        var servedBytes = await served.Content.ReadAsByteArrayAsync();
        Assert.True(servedBytes.Length > 12);
        Assert.Equal((byte)'R', servedBytes[0]);
        Assert.Equal((byte)'W', servedBytes[8]);
    }

    [DatabaseFact]
    public async Task Upload_rejects_non_image_bytes()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var response = await PostUploadAsync(
            auth, "bmw-m5-g90-2026", [(byte)'h', (byte)'e', (byte)'l', (byte)'l', (byte)'o'], "notes.png");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [DatabaseFact]
    public async Task DataReviewer_cannot_upload_media()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.DataReviewer);

        var response = await PostUploadAsync(auth, "bmw-m5-g90-2026", CreatePng(64, 64), "car.png");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    internal static async Task<HttpResponseMessage> PostUploadAsync(
        TestAuth auth,
        string vehicleId,
        byte[] bytes,
        string fileName)
    {
        var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(bytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        content.Add(fileContent, "file", fileName);
        content.Add(new StringContent("Integration test image"), "alt");

        var request = new HttpRequestMessage(
            HttpMethod.Post, $"/api/v1/catalog/vehicles/{vehicleId}/media")
        {
            Content = content,
        };
        request.Headers.Add("X-CSRF-TOKEN", await auth.RefreshCsrfAsync());
        request.Headers.Add("Idempotency-Key", Guid.NewGuid().ToString("N"));
        return await auth.Client.SendAsync(request);
    }

    internal static byte[] CreatePng(int width, int height)
    {
        using var bitmap = new SKBitmap(new SKImageInfo(width, height));
        bitmap.Erase(SKColors.DarkSlateGray);
        using var data = bitmap.Encode(SKEncodedImageFormat.Png, 100);
        return data!.ToArray();
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}

[DatabaseReset]
public sealed class CatalogVehicleMediaUnavailableScanApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleMediaUnavailableScanApiTests), "unavailable");

    [DatabaseFact]
    public async Task Unavailable_scanner_keeps_upload_quarantined_and_invisible()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var uploadResponse = await CatalogVehicleMediaApiTests.PostUploadAsync(
            auth, "bmw-m5-g90-2026", CatalogVehicleMediaApiTests.CreatePng(120, 80), "car.png");
        Assert.Equal(HttpStatusCode.OK, uploadResponse.StatusCode);
        var upload = await uploadResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();

        var processResponse = await auth.PostJsonAsync(
            $"/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/{upload!.Id}/process", new { });
        Assert.Equal(HttpStatusCode.InternalServerError, processResponse.StatusCode);

        var detail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.DoesNotContain(detail!.Media, media => media.Src.Contains("quarantine", StringComparison.Ordinal));
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}

[DatabaseReset]
public sealed class CatalogVehicleMediaInfectedScanApiTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory =
        VeloraApiFactory.CreateForTestClass(typeof(CatalogVehicleMediaInfectedScanApiTests), "infected");

    [DatabaseFact]
    public async Task Infected_scan_rejects_upload_and_never_serves_it()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var uploadResponse = await CatalogVehicleMediaApiTests.PostUploadAsync(
            auth, "bmw-m5-g90-2026", CatalogVehicleMediaApiTests.CreatePng(120, 80), "car.png");
        Assert.Equal(HttpStatusCode.OK, uploadResponse.StatusCode);
        var upload = await uploadResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();

        var processResponse = await auth.PostJsonAsync(
            $"/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/{upload!.Id}/process", new { });
        Assert.Equal(HttpStatusCode.OK, processResponse.StatusCode);
        var processed = await processResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.Equal("Rejected", processed!.Status);

        var detail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.DoesNotContain(detail!.Media, media => media.Src.Contains("quarantine", StringComparison.Ordinal));
        Assert.DoesNotContain(detail.Media, media => media.Src.Contains("processed", StringComparison.Ordinal));
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
