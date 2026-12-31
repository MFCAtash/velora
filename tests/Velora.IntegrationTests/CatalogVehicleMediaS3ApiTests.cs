using System.IO;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Velora.Catalog.Application.Vehicles;
using Velora.Identity.Domain;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

[DatabaseReset]
public sealed class CatalogVehicleMediaS3ApiTests : IAsyncDisposable
{
    private readonly FakeS3Server _s3 = new();
    private readonly string _publicBaseUrl;
    private readonly VeloraApiFactory _factory;

    public CatalogVehicleMediaS3ApiTests()
    {
        _publicBaseUrl = $"{_s3.BaseUrl}/velora-test-media";
        _factory = VeloraApiFactory.CreateWithS3Media(
            typeof(CatalogVehicleMediaS3ApiTests),
            "clean",
            new S3MediaTestSettings(
                "velora-test-media",
                "eu-central-1",
                _s3.BaseUrl,
                "tenant-a",
                _publicBaseUrl));
    }

    [DatabaseFact]
    public async Task Upload_and_process_store_quarantine_and_processed_in_s3_with_public_processed_urls()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);

        var uploadResponse = await CatalogVehicleMediaApiTests.PostUploadAsync(
            auth, "bmw-m5-g90-2026", CatalogVehicleMediaApiTests.CreatePng(800, 450), "car.png");
        Assert.Equal(HttpStatusCode.OK, uploadResponse.StatusCode);
        var upload = await uploadResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.NotNull(upload);

        // Quarantine object is private: stored only under the S3 backend, never served locally.
        var quarantineName = Path.GetFileName(upload!.File);
        var quarantineKey = FakeS3Server.Key("velora-test-media", $"tenant-a/quarantine/{quarantineName}");
        Assert.True(_s3.Objects.ContainsKey(quarantineKey));
        var quarantineObject = _s3.Objects[quarantineKey];
        Assert.Equal("image/png", quarantineObject.ContentType);
        Assert.Equal("private, no-store", quarantineObject.CacheControl);
        var quarantineFetch = await auth.Client.GetAsync(upload.File);
        Assert.Equal(HttpStatusCode.NotFound, quarantineFetch.StatusCode);

        var processResponse = await auth.PostJsonAsync(
            $"/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/{upload.Id}/process", new { });
        Assert.Equal(HttpStatusCode.OK, processResponse.StatusCode);
        var processed = await processResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.NotNull(processed);

        // Processed URL is built from the configured public CDN origin (the fake S3 endpoint here).
        Assert.StartsWith($"{_publicBaseUrl}/tenant-a/processed/", processed!.File, StringComparison.Ordinal);
        Assert.EndsWith(".webp", processed.File, StringComparison.Ordinal);
        var processedName = Path.GetFileName(processed.File);
        var processedKey = FakeS3Server.Key("velora-test-media", $"tenant-a/processed/{processedName}");
        Assert.True(_s3.Objects.ContainsKey(processedKey));
        Assert.Equal("image/webp", _s3.Objects[processedKey].ContentType);

        // The public URL serves the processed derivative through the configured origin.
        using var publicClient = new HttpClient();
        using var publicResponse = await publicClient.GetAsync(processed.File);
        Assert.Equal(HttpStatusCode.OK, publicResponse.StatusCode);
        var servedBytes = await publicResponse.Content.ReadAsByteArrayAsync();
        Assert.True(servedBytes.Length > 12);
        Assert.Equal((byte)'R', servedBytes[0]);
        Assert.Equal((byte)'W', servedBytes[8]);

        // Relative /media/processed URLs are not served by the API in S3 mode.
        var relativeFetch = await auth.Client.GetAsync($"/media/processed/{processedName}");
        Assert.Equal(HttpStatusCode.NotFound, relativeFetch.StatusCode);

        var beforeDetail = await auth.Client.GetFromJsonAsync<VehicleDetailDto>(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026");
        Assert.Contains(beforeDetail!.Media, media => media.Src == processed.File);
    }

    [DatabaseFact]
    public async Task Presign_then_direct_put_and_complete_quarantines_after_validation()
    {
        await using var auth = await TestAuth.SignInAsync(_factory, Roles.ContentEditor);
        var png = CatalogVehicleMediaApiTests.CreatePng(640, 360);

        var presignResponse = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/presign",
            new { contentType = "image/png", sizeBytes = png.Length });
        Assert.Equal(HttpStatusCode.OK, presignResponse.StatusCode);
        var presigned = await presignResponse.Content.ReadFromJsonAsync<PresignedVehicleMediaUploadDto>();
        Assert.NotNull(presigned);
        Assert.Equal("PUT", presigned!.Method);
        Assert.Equal("image/png", presigned.ContentType);
        Assert.StartsWith("/media/quarantine/", presigned.File);
        Assert.Contains("X-Amz-Signature=", presigned.UploadUrl, StringComparison.Ordinal);
        Assert.True(presigned.ExpiresAt > DateTimeOffset.UtcNow);

        using var direct = new HttpClient();
        using var put = new HttpRequestMessage(HttpMethod.Put, presigned.UploadUrl)
        {
            Content = new ByteArrayContent(png),
        };
        put.Content.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        using var putResponse = await direct.SendAsync(put);
        Assert.True(putResponse.IsSuccessStatusCode, $"Direct PUT failed: {putResponse.StatusCode}");

        var completeResponse = await auth.PostJsonAsync(
            "/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/complete",
            new
            {
                storedName = presigned.StoredName,
                fileName = "presigned.png",
                alt = "Presigned car",
            });
        Assert.Equal(HttpStatusCode.OK, completeResponse.StatusCode);
        var upload = await completeResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.NotNull(upload);
        Assert.Equal("Quarantined", upload!.Status);
        Assert.Equal(640, upload.Width);
        Assert.StartsWith("/media/quarantine/", upload.File);
        Assert.NotEqual(presigned.StoredName, Path.GetFileName(upload.File));

        var stagedKey = FakeS3Server.Key("velora-test-media", $"tenant-a/quarantine/{presigned.StoredName}");
        Assert.False(_s3.Objects.ContainsKey(stagedKey));

        var processResponse = await auth.PostJsonAsync(
            $"/api/v1/catalog/vehicles/bmw-m5-g90-2026/media/{upload.Id}/process", new { });
        Assert.Equal(HttpStatusCode.OK, processResponse.StatusCode);
        var processed = await processResponse.Content.ReadFromJsonAsync<VehicleMediaUploadDto>();
        Assert.Equal("Processed", processed!.Status);
        Assert.StartsWith($"{_publicBaseUrl}/tenant-a/processed/", processed.File, StringComparison.Ordinal);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
