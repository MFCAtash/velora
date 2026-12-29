using SkiaSharp;
using Velora.Commerce.Application.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Commerce-owned seller photo pipeline (I-20). Accepts only JPEG/PNG/WebP bytes, rejects
/// oversized or undecodable images, applies EXIF orientation, bounds the longest edge and
/// re-encodes as WebP so EXIF/GPS metadata never reaches private storage. Deliberately separate
/// from Catalog's media pipeline to keep Commerce independent of Catalog.
/// </summary>
public sealed class SkiaSharpSellerPhotoProcessor : ISellerPhotoProcessor
{
    public const int MaxProcessedEdge = 1920;
    public const int WebPQuality = 82;
    public const long MaxInputPixels = 40_000_000;

    public SellerPhotoProcessingResult? Process(byte[] bytes)
    {
        if (!HasSupportedMagic(bytes))
        {
            return null;
        }

        try
        {
            using var stream = new SKMemoryStream(bytes);
            using var codec = SKCodec.Create(stream);
            if (codec is null)
            {
                return null;
            }

            var info = codec.Info;
            if (info.Width <= 0 || info.Height <= 0 || (long)info.Width * info.Height > MaxInputPixels)
            {
                return null;
            }

            var origin = codec.EncodedOrigin;
            using var decoded = SKBitmap.Decode(bytes);
            if (decoded is null || decoded.Width <= 0 || decoded.Height <= 0)
            {
                return null;
            }

            using var oriented = ApplyOrientation(decoded, origin);
            var working = oriented ?? decoded;
            using var resized = ResizeToFit(working, MaxProcessedEdge);
            var output = resized ?? working;

            using var encoded = output.Encode(SKEncodedImageFormat.Webp, WebPQuality);
            if (encoded is null)
            {
                return null;
            }

            return new SellerPhotoProcessingResult(encoded.ToArray(), output.Width, output.Height);
        }
        catch (Exception exception) when (exception is InvalidOperationException or ArgumentException or IOException)
        {
            return null;
        }
    }

    private static bool HasSupportedMagic(byte[] bytes)
    {
        if (bytes is null || bytes.Length < 12)
        {
            return false;
        }

        // JPEG: FF D8 FF
        if (bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return true;
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47
            && bytes[4] == 0x0D && bytes[5] == 0x0A && bytes[6] == 0x1A && bytes[7] == 0x0A)
        {
            return true;
        }

        // WebP: RIFF....WEBP
        return bytes[0] == (byte)'R' && bytes[1] == (byte)'I' && bytes[2] == (byte)'F' && bytes[3] == (byte)'F'
            && bytes[8] == (byte)'W' && bytes[9] == (byte)'E' && bytes[10] == (byte)'B' && bytes[11] == (byte)'P';
    }

    private static SKBitmap? ResizeToFit(SKBitmap source, int maxEdge)
    {
        var longest = Math.Max(source.Width, source.Height);
        if (longest <= maxEdge)
        {
            return null;
        }

        var scale = maxEdge / (double)longest;
        var width = Math.Max(1, (int)Math.Round(source.Width * scale));
        var height = Math.Max(1, (int)Math.Round(source.Height * scale));
        var dest = new SKBitmap(new SKImageInfo(width, height));
        try
        {
            if (!source.ScalePixels(dest, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear)))
            {
                dest.Dispose();
                return null;
            }

            return dest;
        }
        catch
        {
            dest.Dispose();
            throw;
        }
    }

    private static SKBitmap? ApplyOrientation(SKBitmap source, SKEncodedOrigin origin)
    {
        if (origin == SKEncodedOrigin.TopLeft)
        {
            return null;
        }

        var swap = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;
        var width = swap ? source.Height : source.Width;
        var height = swap ? source.Width : source.Height;
        var dest = new SKBitmap(new SKImageInfo(width, height));
        try
        {
            using var canvas = new SKCanvas(dest);
            canvas.Clear(SKColors.Transparent);

            var w = source.Width;
            var h = source.Height;
            var matrix = origin switch
            {
                SKEncodedOrigin.TopRight => new SKMatrix(-1, 0, w, 0, 1, 0, 0, 0, 1),
                SKEncodedOrigin.BottomRight => new SKMatrix(-1, 0, w, 0, -1, h, 0, 0, 1),
                SKEncodedOrigin.BottomLeft => new SKMatrix(1, 0, 0, 0, -1, h, 0, 0, 1),
                SKEncodedOrigin.LeftTop => new SKMatrix(0, 1, 0, 1, 0, 0, 0, 0, 1),
                SKEncodedOrigin.RightTop => new SKMatrix(0, -1, h, 1, 0, 0, 0, 0, 1),
                SKEncodedOrigin.RightBottom => new SKMatrix(0, -1, h, -1, 0, w, 0, 0, 1),
                SKEncodedOrigin.LeftBottom => new SKMatrix(0, 1, 0, -1, 0, w, 0, 0, 1),
                _ => SKMatrix.Identity,
            };

            canvas.SetMatrix(matrix);
            canvas.DrawBitmap(source, 0, 0, new SKSamplingOptions(SKFilterMode.Linear, SKMipmapMode.Linear));
            canvas.Flush();
            return dest;
        }
        catch
        {
            dest.Dispose();
            throw;
        }
    }
}
