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
    public async Task Processor_ProducesVariantsAccentColorBlurhashAndStripsExif()
    {
        var processor = new SkiaSharpMediaProcessor();

        var processed = await processor.ProcessAsync(CreatePng(2000, 1000));

        Assert.Equal(1920, processed.Width);
        Assert.Equal(960, processed.Height);
        Assert.Equal("#4682B4", processed.AccentColor);
        Assert.False(string.IsNullOrWhiteSpace(processed.Blurhash));
        Assert.True(processed.Blurhash.Length > 20);
        Assert.True(processed.ExifRemoved);
        Assert.Equal(3, processed.Variants.Count);
        var thumb = Assert.Single(processed.Variants, v => v.Name == "thumb");
        Assert.Equal(320, thumb.Width);
        Assert.Equal(160, thumb.Height);
        var card = Assert.Single(processed.Variants, v => v.Name == "card");
        Assert.Equal(800, card.Width);
        Assert.Equal(400, card.Height);
        var hero = Assert.Single(processed.Variants, v => v.Name == "hero");
        Assert.Equal(1920, hero.Width);
        Assert.Equal(processed.WebPBytes, hero.WebPBytes);
    }

    [Fact]
    public async Task Processor_AppliesExifOrientationAndDropsMetadata()
    {
        using var bitmap = new SKBitmap(new SKImageInfo(200, 100));
        bitmap.Erase(SKColors.OrangeRed);
        using var encoded = bitmap.Encode(SKEncodedImageFormat.Jpeg, 95);
        var jpegWithExif = InjectExifOrientation(encoded!.ToArray(), orientation: 6);
        var processor = new SkiaSharpMediaProcessor();

        var probe = processor.Probe(jpegWithExif);

        Assert.NotNull(probe);
        Assert.Equal(100, probe!.Width);
        Assert.Equal(200, probe.Height);

        var processed = await processor.ProcessAsync(jpegWithExif);
        Assert.Equal(100, processed.Width);
        Assert.Equal(200, processed.Height);
        Assert.DoesNotContain("Exif", System.Text.Encoding.ASCII.GetString(processed.WebPBytes), StringComparison.Ordinal);
        Assert.DoesNotContain("GPS", System.Text.Encoding.ASCII.GetString(processed.WebPBytes), StringComparison.Ordinal);
    }

    [Fact]
    public void BlurHash_IsDeterministicAndValidLength()
    {
        using var bitmap = new SKBitmap(new SKImageInfo(16, 16));
        bitmap.Erase(SKColors.SteelBlue);

        var hash1 = BlurHashEncoder.Encode(bitmap);
        var hash2 = BlurHashEncoder.Encode(bitmap);

        Assert.Equal(hash1, hash2);
        Assert.Equal(28, hash1.Length);
    }

    [Fact]
    public void Processor_RejectsCorruptBytes()
    {
        var processor = new SkiaSharpMediaProcessor();

        Assert.Null(processor.Probe([(byte)'N', (byte)'O', (byte)'P', (byte)'E']));
        Assert.Null(processor.Probe([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3]));
    }

    private static byte[] InjectExifOrientation(byte[] jpeg, ushort orientation)
    {
        var exif = new List<byte> { 0x45, 0x78, 0x69, 0x66, 0x00, 0x00 }; // "Exif\0\0"
        // Little-endian TIFF header.
        exif.AddRange(new byte[] { 0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00 });
        // IFD0: one entry.
        exif.AddRange(new byte[] { 0x01, 0x00 });
        // Orientation tag (0x0112), SHORT (3), count 1, value = orientation.
        exif.AddRange(new byte[] { 0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00 });
        exif.AddRange(BitConverter.GetBytes(orientation));
        exif.AddRange(new byte[] { 0x00, 0x00 });
        exif.AddRange(new byte[] { 0x00, 0x00, 0x00, 0x00 });

        var payloadLength = exif.Count;
        var segment = new List<byte> { 0xFF, 0xE1 };
        segment.Add((byte)((payloadLength + 2) >> 8));
        segment.Add((byte)((payloadLength + 2) & 0xFF));
        segment.AddRange(exif);

        var result = new List<byte>(jpeg.Length + segment.Count);
        result.AddRange(jpeg.Take(2)); // SOI
        result.AddRange(segment);
        result.AddRange(jpeg.Skip(2));
        return result.ToArray();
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
