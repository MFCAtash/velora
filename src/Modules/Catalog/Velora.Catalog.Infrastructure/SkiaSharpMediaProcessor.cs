using SkiaSharp;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// SkiaSharp-backed probing/resizing (B-06) extended in F5B: EXIF orientation is applied before
/// re-encoding (metadata/GPS is never carried into the served WebP), responsive thumb/card/hero
/// variants are produced, and a dominant accent colour + BlurHash placeholder are derived.
/// Chosen over ImageSharp because current ImageSharp packages require a paid license for Release builds.
/// </summary>
public sealed class SkiaSharpMediaProcessor : IMediaImageProcessor
{
    public const int MaxProcessedWidth = 1920;
    public const int WebPQuality = 82;
    public const int ThumbWidth = 320;
    public const int CardWidth = 800;
    public const int HeroWidth = MaxProcessedWidth;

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

            var origin = ReadOrigin(bytes);
            var swap = SwapsDimensions(origin);
            var width = swap ? bitmap.Height : bitmap.Width;
            var height = swap ? bitmap.Width : bitmap.Height;
            return new MediaProbeResult(detected.Value.ContentType, detected.Value.Extension, width, height);
        }
        catch (Exception ex) when (ex is InvalidOperationException or IOException or ArgumentException)
        {
            return null;
        }
    }

    public Task<ProcessedMediaResult> ProcessAsync(byte[] bytes, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();

        using var decoded = SKBitmap.Decode(bytes)
            ?? throw new InvalidOperationException("Uploaded file is not a decodable image.");

        // Decoding + re-encoding strips EXIF/GPS/ICC metadata; orientation is baked into pixels
        // first so portrait phone photos stay upright (F5B).
        var origin = ReadOrigin(bytes);
        using var oriented = ApplyOrientation(decoded, origin);
        using var working = oriented ?? decoded;

        var hero = EncodeVariant(working, HeroWidth);
        var card = EncodeVariant(working, CardWidth);
        var thumb = EncodeVariant(working, ThumbWidth);

        using var sample = CreateSample(working, 32);
        var blurhash = BlurHashEncoder.Encode(sample, 4, 3);
        var accentColor = ComputeAccentColor(sample);

        var variants = new List<ProcessedMediaVariant>(3)
        {
            new("thumb", thumb.Bytes, thumb.Width, thumb.Height),
            new("card", card.Bytes, card.Width, card.Height),
            new("hero", hero.Bytes, hero.Width, hero.Height),
        };

        return Task.FromResult(new ProcessedMediaResult(
            hero.Bytes,
            hero.Width,
            hero.Height,
            variants,
            accentColor,
            blurhash,
            ExifRemoved: true));
    }

    private static (byte[] Bytes, int Width, int Height) EncodeVariant(SKBitmap source, int maxWidth)
    {
        var targetWidth = Math.Min(source.Width, maxWidth);
        var targetHeight = Math.Max(1, (int)Math.Round(source.Height * (double)targetWidth / source.Width));

        SKBitmap? resized = null;
        try
        {
            SKBitmap working = source;
            if (targetWidth != source.Width || targetHeight != source.Height)
            {
                resized = new SKBitmap(new SKImageInfo(targetWidth, targetHeight));
                source.ScalePixels(
                    resized,
                    new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
                working = resized;
            }

            using var data = working.Encode(SKEncodedImageFormat.Webp, WebPQuality)
                ?? throw new InvalidOperationException("WebP encode failed.");
            return (data.ToArray(), working.Width, working.Height);
        }
        finally
        {
            resized?.Dispose();
        }
    }

    private static SKBitmap CreateSample(SKBitmap source, int maxDimension)
    {
        var scale = Math.Min(1.0, maxDimension / (double)Math.Max(source.Width, source.Height));
        var width = Math.Max(1, (int)Math.Round(source.Width * scale));
        var height = Math.Max(1, (int)Math.Round(source.Height * scale));
        if (width == source.Width && height == source.Height)
        {
            return source.Copy();
        }

        var sample = new SKBitmap(new SKImageInfo(width, height));
        source.ScalePixels(sample, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
        return sample;
    }

    private static string ComputeAccentColor(SKBitmap sample)
    {
        double r = 0, g = 0, b = 0;
        long count = 0;
        for (var y = 0; y < sample.Height; y++)
        {
            for (var x = 0; x < sample.Width; x++)
            {
                var pixel = sample.GetPixel(x, y);
                if (pixel.Alpha < 16)
                {
                    continue;
                }

                r += pixel.Red;
                g += pixel.Green;
                b += pixel.Blue;
                count++;
            }
        }

        if (count == 0)
        {
            return "#000000";
        }

        var red = (int)Math.Round(r / count);
        var green = (int)Math.Round(g / count);
        var blue = (int)Math.Round(b / count);
        return $"#{red:X2}{green:X2}{blue:X2}";
    }

    private static SKEncodedOrigin ReadOrigin(byte[] bytes)
    {
        try
        {
            using var stream = new SKMemoryStream(bytes);
            using var codec = SKCodec.Create(stream);
            return codec?.EncodedOrigin ?? SKEncodedOrigin.TopLeft;
        }
        catch (Exception ex) when (ex is InvalidOperationException or ArgumentException or IOException)
        {
            return SKEncodedOrigin.TopLeft;
        }
    }

    private static bool SwapsDimensions(SKEncodedOrigin origin) =>
        origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;

    /// <summary>Returns a new oriented bitmap, or null when the origin is already TopLeft.</summary>
    private static SKBitmap? ApplyOrientation(SKBitmap source, SKEncodedOrigin origin)
    {
        if (origin == SKEncodedOrigin.TopLeft)
        {
            return null;
        }

        var swap = SwapsDimensions(origin);
        var width = swap ? source.Height : source.Width;
        var height = swap ? source.Width : source.Height;
        var dest = new SKBitmap(new SKImageInfo(width, height));
        using var canvas = new SKCanvas(dest);
        canvas.Clear(SKColors.Transparent);

        var w = source.Width;
        var h = source.Height;
        var matrix = origin switch
        {
            SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, w, 0, 1, 0, 0, 0, 1),
            SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, w, 0, -1, h, 0, 0, 1),
            SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, h, 0, 0, 1),
            // Transpose: destination (x', y') = (y, x).
            SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
            // Rotate 90 degrees clockwise.
            SKEncodedOrigin.RightTop => new SKMatrix(0, -1, h, 1, 0, 0, 0, 0, 1),
            // Transverse: destination (x', y') = (h - 1 - y, w - 1 - x).
            SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, h, -1, 0, w, 0, 0, 1),
            // Rotate 270 degrees clockwise (90 counter-clockwise).
            SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, w, 0, 0, 1),
            _ => SKMatrix.Identity,
        };

        canvas.SetMatrix(matrix);
        canvas.DrawBitmap(source, 0, 0, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
        canvas.Flush();
        return dest;
    }
}
