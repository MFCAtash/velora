using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;

namespace Velora.Commerce.Api.Sales;

/// <summary>Private MVP-0 proof storage for manual finance receipts. No card data; no public serving.</summary>
internal static partial class SalesProofStorage
{
    private const long MaxProofBytes = 5 * 1024 * 1024;
    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf",
        "image/jpeg",
        "image/png",
    };

    public static string Root => Path.Combine(Directory.GetCurrentDirectory(), "artifacts", "proof", "finance");

    public static bool IsAllowed(IFormFile file)
    {
        if (file.Length <= 0 || file.Length > MaxProofBytes) return false;
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext is not (".pdf" or ".jpg" or ".jpeg" or ".png")) return false;
        if (!AllowedContentTypes.Contains(file.ContentType)) return false;
        return HasMatchingMagic(file, ext);
    }

    private static bool HasMatchingMagic(IFormFile file, string ext)
    {
        Span<byte> header = stackalloc byte[8];
        int read;
        using (var stream = file.OpenReadStream())
        {
            read = stream.Read(header);
        }

        if (read < 3) return false;
        return ext switch
        {
            ".pdf" => read >= 5 && header[..5].SequenceEqual("%PDF-"u8),
            ".png" => read >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            ".jpg" or ".jpeg" => header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
            _ => false,
        };
    }

    public static async Task<string> SaveAsync(IFormFile file, CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(Root);
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext == ".jpeg") ext = ".jpg";
        var assetId = Guid.CreateVersion7().ToString("N") + ext;
        var safePath = SafeAssetPath(assetId);
        await using (var stream = File.Create(safePath))
        {
            await file.CopyToAsync(stream, cancellationToken);
        }

        return assetId;
    }

    public static bool TryGetPath(string assetId, out string path, out string contentType)
    {
        path = string.Empty;
        contentType = "application/octet-stream";
        if (!AssetIdRegex().IsMatch(assetId)) return false;

        var safePath = SafeAssetPath(assetId);
        if (!File.Exists(safePath)) return false;

        path = safePath;
        contentType = Path.GetExtension(assetId).ToLowerInvariant() switch
        {
            ".pdf" => "application/pdf",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            _ => "application/octet-stream",
        };
        return true;
    }

    private static string SafeAssetPath(string assetId)
    {
        var root = Path.GetFullPath(Root);
        var fullPath = Path.GetFullPath(Path.Combine(root, assetId));
        if (!fullPath.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Invalid proof asset path.");
        }

        return fullPath;
    }

    [GeneratedRegex(@"^[a-f0-9]{32}\.(pdf|png|jpg|jpeg)$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex AssetIdRegex();
}
