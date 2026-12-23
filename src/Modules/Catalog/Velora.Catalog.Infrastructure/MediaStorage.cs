using Microsoft.Extensions.Configuration;

namespace Velora.Catalog.Infrastructure;

/// <summary>Binary media storage backend selected by <c>Media:Provider</c> (ADR-028).</summary>
public enum MediaStorageProvider
{
    Local,
    S3,
}

/// <summary>Reads and validates the media storage backend selection.</summary>
public static class MediaStorage
{
    public const string ConfigurationKey = "Media:Provider";

    public static MediaStorageProvider ResolveProvider(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var configured = configuration[ConfigurationKey]?.Trim();
        if (string.IsNullOrEmpty(configured)
            || configured.Equals("Local", StringComparison.OrdinalIgnoreCase))
        {
            return MediaStorageProvider.Local;
        }

        if (configured.Equals("S3", StringComparison.OrdinalIgnoreCase))
        {
            return MediaStorageProvider.S3;
        }

        throw new InvalidOperationException(
            $"Unsupported {ConfigurationKey} '{configured}'. Supported values are 'Local' and 'S3'.");
    }

    public static bool UsesS3(IConfiguration configuration) =>
        ResolveProvider(configuration) == MediaStorageProvider.S3;
}

/// <summary>
/// Store-relative path helpers shared by the local and S3 implementations. Only generated
/// filenames under <c>quarantine/</c> or <c>processed/</c> (or a legacy bare filename) are
/// accepted, so caller-controlled references can never traverse outside the store.
/// </summary>
internal static class MediaStoragePath
{
    public const string Quarantine = "quarantine";
    public const string Processed = "processed";

    public static string NormalizeUploadExtension(string? extension)
    {
        var candidate = (extension ?? string.Empty).Trim().ToLowerInvariant();
        if (!candidate.StartsWith('.'))
        {
            candidate = $".{candidate}";
        }

        return candidate switch
        {
            ".jpg" or ".jpeg" or ".png" or ".webp" => candidate,
            _ => throw new ArgumentException("Only JPEG, PNG and WebP media extensions are supported.", nameof(extension)),
        };
    }

    public static string NewStoredName(string normalizedExtension) =>
        $"{Guid.CreateVersion7():N}{normalizedExtension}";

    public static string ContentTypeFor(string normalizedExtension) => normalizedExtension switch
    {
        ".jpg" or ".jpeg" => "image/jpeg",
        ".png" => "image/png",
        ".webp" => "image/webp",
        _ => throw new ArgumentException("Unsupported media extension.", nameof(normalizedExtension)),
    };

    public static bool IsSafeFileName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Length > 255 || name is "." or "..")
        {
            return false;
        }

        foreach (var ch in name)
        {
            if (!char.IsAsciiLetterOrDigit(ch) && ch is not ('.' or '_' or '-'))
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>
    /// Maps <c>/media/{scope}/{name}</c>, <c>{scope}/{name}</c> or a bare filename to a
    /// canonical store-relative path. Returns <c>null</c> for traversal or unknown shapes.
    /// </summary>
    public static string? ResolveRelativePath(string? file)
    {
        if (string.IsNullOrWhiteSpace(file))
        {
            return null;
        }

        var normalized = file.Replace('\\', '/').Trim().TrimStart('/');
        if (normalized.StartsWith("media/", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized["media/".Length..];
        }

        var segments = normalized.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length == 2
            && (segments[0].Equals(Quarantine, StringComparison.OrdinalIgnoreCase)
                || segments[0].Equals(Processed, StringComparison.OrdinalIgnoreCase))
            && IsSafeFileName(segments[1]))
        {
            return $"{segments[0].ToLowerInvariant()}/{segments[1]}";
        }

        return segments.Length == 1 && IsSafeFileName(segments[0]) ? segments[0] : null;
    }

    public static bool IsValidPrefix(string? prefix)
    {
        if (string.IsNullOrEmpty(prefix))
        {
            return true;
        }

        if (prefix.Length > 128 || prefix.StartsWith('/') || prefix.EndsWith('/'))
        {
            return false;
        }

        foreach (var segment in prefix.Split('/'))
        {
            if (segment.Length == 0 || segment is "." or "..")
            {
                return false;
            }

            foreach (var ch in segment)
            {
                if (!char.IsAsciiLetterOrDigit(ch) && ch is not ('.' or '_' or '-'))
                {
                    return false;
                }
            }
        }

        return true;
    }
}
