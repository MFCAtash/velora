using SkiaSharp;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Minimal BlurHash encoder (https://blurha.sh) used by the media pipeline (F5B) so the UI can
/// show a deterministic placeholder before the WebP loads. Pure managed code, no extra package.
/// </summary>
public static class BlurHashEncoder
{
    private const string Base83 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";

    public static string Encode(SKBitmap bitmap, int componentsX = 4, int componentsY = 3)
    {
        ArgumentNullException.ThrowIfNull(bitmap);
        if (componentsX is < 1 or > 9 || componentsY is < 1 or > 9)
        {
            throw new ArgumentOutOfRangeException(nameof(componentsX), "BlurHash components must be between 1 and 9.");
        }

        if (bitmap.Width <= 0 || bitmap.Height <= 0)
        {
            return string.Empty;
        }

        var factors = ComputeFactors(bitmap, componentsX, componentsY);

        var sizeFlag = (componentsX - 1) + (componentsY - 1) * 9;
        var maxAc = 0.0;
        for (var i = 1; i < factors.Length; i++)
        {
            maxAc = Math.Max(maxAc, Math.Abs(factors[i].R));
            maxAc = Math.Max(maxAc, Math.Abs(factors[i].G));
            maxAc = Math.Max(maxAc, Math.Abs(factors[i].B));
        }

        var quantisedMaximumValue = Math.Clamp((int)Math.Floor(maxAc * 166.0 - 0.5), 0, 82);
        var maximumValue = (quantisedMaximumValue + 1) / 166.0;

        var hash = new System.Text.StringBuilder(6 + 2 * (componentsX * componentsY - 1));
        hash.Append(Encode83(sizeFlag, 1));
        hash.Append(Encode83(quantisedMaximumValue, 1));

        var dc = factors[0];
        var r = Math.Clamp((int)(LinearToSrgb(dc.R) * 255.0 + 0.5), 0, 255);
        var g = Math.Clamp((int)(LinearToSrgb(dc.G) * 255.0 + 0.5), 0, 255);
        var b = Math.Clamp((int)(LinearToSrgb(dc.B) * 255.0 + 0.5), 0, 255);
        hash.Append(Encode83((r << 16) | (g << 8) | b, 4));

        for (var i = 1; i < factors.Length; i++)
        {
            var factor = factors[i];
            var qr = QuantiseAc(factor.R / maximumValue);
            var qg = QuantiseAc(factor.G / maximumValue);
            var qb = QuantiseAc(factor.B / maximumValue);
            hash.Append(Encode83(qr * 19 * 19 + qg * 19 + qb, 2));
        }

        return hash.ToString();
    }

    private static int QuantiseAc(double value) =>
        Math.Clamp((int)(SignPow(value, 0.5) * 9.0 + 9.5), 0, 18);

    private static double SignPow(double value, double exponent) =>
        Math.Sign(value) * Math.Pow(Math.Abs(value), exponent);

    private static (double R, double G, double B)[] ComputeFactors(SKBitmap bitmap, int componentsX, int componentsY)
    {
        var count = componentsX * componentsY;
        var factors = new (double R, double G, double B)[count];
        var width = bitmap.Width;
        var height = bitmap.Height;
        var normalisation = 1.0 / (width * height);

        // Precompute cos tables to keep the pixel loop fast on 32x32..64x64 samples.
        var cosX = new double[componentsX][];
        for (var i = 0; i < componentsX; i++)
        {
            cosX[i] = new double[width];
            for (var x = 0; x < width; x++)
            {
                cosX[i][x] = Math.Cos(Math.PI * i * x / width);
            }
        }

        var cosY = new double[componentsY][];
        for (var j = 0; j < componentsY; j++)
        {
            cosY[j] = new double[height];
            for (var y = 0; y < height; y++)
            {
                cosY[j][y] = Math.Cos(Math.PI * j * y / height);
            }
        }

        for (var y = 0; y < height; y++)
        {
            for (var x = 0; x < width; x++)
            {
                var colour = bitmap.GetPixel(x, y);
                var linearR = SrgbToLinear(colour.Red / 255.0);
                var linearG = SrgbToLinear(colour.Green / 255.0);
                var linearB = SrgbToLinear(colour.Blue / 255.0);

                for (var j = 0; j < componentsY; j++)
                {
                    var basisY = cosY[j][y];
                    for (var i = 0; i < componentsX; i++)
                    {
                        var basis = cosX[i][x] * basisY;
                        var index = j * componentsX + i;
                        factors[index].R += basis * linearR;
                        factors[index].G += basis * linearG;
                        factors[index].B += basis * linearB;
                    }
                }
            }
        }

        for (var i = 0; i < count; i++)
        {
            factors[i] = (factors[i].R * normalisation, factors[i].G * normalisation, factors[i].B * normalisation);
        }

        return factors;
    }

    private static string Encode83(int value, int length)
    {
        var chars = new char[length];
        for (var i = length - 1; i >= 0; i--)
        {
            chars[i] = Base83[value % 83];
            value /= 83;
        }

        return new string(chars);
    }

    internal static double SrgbToLinear(double value) =>
        value <= 0.04045 ? value / 12.92 : Math.Pow((value + 0.055) / 1.055, 2.4);

    internal static double LinearToSrgb(double value) =>
        value <= 0.0031308 ? value * 12.92 : 1.055 * Math.Pow(value, 1.0 / 2.4) - 0.055;
}
