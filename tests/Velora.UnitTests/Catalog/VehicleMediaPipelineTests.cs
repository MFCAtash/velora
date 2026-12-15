using SkiaSharp;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleMediaPipelineTests
{
    private static byte[] CreatePng(int width, int height)
    {
        using var bitmap = new SKBitmap(new SKImageInfo(width, height));
        bitmap.Erase(SKColors.SteelBlue);
        using var data = bitmap.Encode(SKEncodedImageFormat.Png, 100);
        return data!.ToArray();
    }

    [Fact]
    public void Processor_ProbesPngDimensions()
    {
        var processor = new SkiaSharpMediaProcessor();

        var probe = processor.Probe(CreatePng(320, 200));

        Assert.NotNull(probe);
        Assert.Equal("image/png", probe!.ContentType);
        Assert.Equal(".png", probe.Extension);
        Assert.Equal(320, probe.Width);
        Assert.Equal(200, probe.Height);
    }

    [Fact]
    public async Task Processor_ResizesToMaxWidthAndEncodesWebP()
    {
        var processor = new SkiaSharpMediaProcessor();

        var processed = await processor.ProcessAsync(CreatePng(2000, 100));

        Assert.Equal(1920, processed.Width);
        Assert.True(processed.WebPBytes.Length > 12);
        Assert.Equal((byte)'R', processed.WebPBytes[0]);
        Assert.Equal((byte)'I', processed.WebPBytes[1]);
        Assert.Equal((byte)'F', processed.WebPBytes[2]);
        Assert.Equal((byte)'F', processed.WebPBytes[3]);
        Assert.Equal((byte)'W', processed.WebPBytes[8]);
        Assert.Equal((byte)'E', processed.WebPBytes[9]);
        Assert.Equal((byte)'B', processed.WebPBytes[10]);
        Assert.Equal((byte)'P', processed.WebPBytes[11]);
    }

    [Fact]
    public void Processor_RejectsCorruptBytes()
    {
        var processor = new SkiaSharpMediaProcessor();

        Assert.Null(processor.Probe([(byte)'N', (byte)'O', (byte)'P', (byte)'E']));
        Assert.Null(processor.Probe([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3]));
    }

    [Fact]
    public void Upload_StartsQuarantinedAndUnverified()
    {
        var media = VehicleMedia.ForUpload(
            "bmw-m5-g90-2026",
            "/media/quarantine/abc.jpg",
            "Alt",
            null,
            "Credit",
            "Owned",
            null,
            null,
            "image/jpeg",
            1234,
            640,
            480,
            "photo.jpg",
            new string('a', 64));

        Assert.Equal(MediaStatus.Quarantined, media.Status);
        Assert.False(media.Verified);
        Assert.Equal("image/jpeg", media.ContentType);
        Assert.Equal(1234, media.SizeBytes);
    }

    [Fact]
    public void MarkProcessed_ServesDerivative_AndMarkRejectedNeverServes()
    {
        var processed = VehicleMedia.ForUpload(
            "v1", "/media/quarantine/a.jpg", "Alt", null, null, null, null, null,
            "image/jpeg", 10, 100, 80, "a.jpg", new string('b', 64));
        processed.MarkProcessed("/media/processed/a.webp", 1920, 1080);

        Assert.Equal(MediaStatus.Processed, processed.Status);
        Assert.Equal("/media/processed/a.webp", processed.File);
        Assert.Equal(1920, processed.Width);

        var rejected = VehicleMedia.ForUpload(
            "v1", "/media/quarantine/b.jpg", "Alt", null, null, null, null, null,
            "image/jpeg", 10, 100, 80, "b.jpg", new string('c', 64));
        rejected.MarkRejected();

        Assert.Equal(MediaStatus.Rejected, rejected.Status);
    }
}
