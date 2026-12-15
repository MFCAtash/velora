using SkiaSharp;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// SkiaSharp-backed probing/resizing (B-06): decode validation, max-width resize, WebP encode.
/// Chosen over ImageSharp because current ImageSharp packages require a paid license for Release builds.
/// </summary>
public sealed class SkiaSharpMediaProcessor : IMediaImageProcessor
{
    public const int MaxProcessedWidth = 1920;
    public const int WebPQuality = 82;

    public MediaProbeResult? Probe(byte[] bytes)
    {
        var detected = UploadVehicleMediaHandler.DetectImage(bytes);
        if (detected is null)
        {
            return null;
        }

        try
        {
            using var bitmap = SKBitmap.Decode(bytes);
            if (bitmap is null)
            {
                return null;
            }

            return new MediaProbeResult(detected.Value.ContentType, detected.Value.Extension, bitmap.Width, bitmap.Height);
        }
        catch (Exception ex) when (ex is InvalidOperationException or IOException or ArgumentException)
        {
            return null;
        }
    }

    public Task<ProcessedMediaResult> ProcessAsync(byte[] bytes, CancellationToken cancellationToken = default)
    {
        using var bitmap = SKBitmap.Decode(bytes)
            ?? throw new InvalidOperationException("Uploaded file is not a decodable image.");

        SKBitmap working = bitmap;
        SKBitmap? resized = null;
        try
        {
            if (bitmap.Width > MaxProcessedWidth)
            {
                var scaledHeight = Math.Max(1, (int)Math.Round(bitmap.Height * (double)MaxProcessedWidth / bitmap.Width));
                var destInfo = new SKImageInfo(MaxProcessedWidth, scaledHeight);
                resized = new SKBitmap(destInfo);
                bitmap.ScalePixels(resized, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
                working = resized;
            }

            using var data = working.Encode(SKEncodedImageFormat.Webp, WebPQuality)
                ?? throw new InvalidOperationException("WebP encode failed.");
            return Task.FromResult(new ProcessedMediaResult(data.ToArray(), working.Width, working.Height));
        }
        finally
        {
            resized?.Dispose();
        }
    }
}
