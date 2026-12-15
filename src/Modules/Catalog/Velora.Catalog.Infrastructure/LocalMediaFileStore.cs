using Microsoft.Extensions.Configuration;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>Resolves the local media store root shared by the file store and static serving (B-06).</summary>
public static class MediaStorePath
{
    public const string ConfigurationKey = "Media:StorePath";

    public static string Root(IConfiguration configuration)
    {
        var configured = configuration[ConfigurationKey];
        if (!string.IsNullOrWhiteSpace(configured))
        {
            return Path.IsPathFullyQualified(configured)
                ? configured
                : Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, configured));
        }

        return Path.Combine(AppContext.BaseDirectory, "media-store");
    }

    public static string QuarantinePath(IConfiguration configuration) =>
        Path.Combine(Root(configuration), "quarantine");

    public static string ProcessedPath(IConfiguration configuration) =>
        Path.Combine(Root(configuration), "processed");
}

/// <summary>Local-filesystem media store (B-06). Object storage replaces this behind the same port.</summary>
public sealed class LocalMediaFileStore(IConfiguration configuration) : IMediaFileStore
{
    public Task<string> SaveQuarantineAsync(byte[] bytes, string extension, CancellationToken cancellationToken = default) =>
        SaveAsync(MediaStorePath.QuarantinePath(configuration), bytes, extension, cancellationToken);

    public Task<string> SaveProcessedAsync(byte[] webpBytes, CancellationToken cancellationToken = default) =>
        SaveAsync(MediaStorePath.ProcessedPath(configuration), webpBytes, ".webp", cancellationToken);

    public async Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default)
    {
        var path = ResolveStoredPath(file);
        if (path is null || !File.Exists(path))
        {
            return null;
        }

        return await File.ReadAllBytesAsync(path, cancellationToken);
    }

    public Task DeleteAsync(string file, CancellationToken cancellationToken = default)
    {
        var path = ResolveStoredPath(file);
        if (path is not null && File.Exists(path))
        {
            File.Delete(path);
        }

        return Task.CompletedTask;
    }

    private static async Task<string> SaveAsync(
        string directory,
        byte[] bytes,
        string extension,
        CancellationToken cancellationToken)
    {
        Directory.CreateDirectory(directory);
        var safeExtension = extension.StartsWith('.') ? extension.ToLowerInvariant() : $".{extension.ToLowerInvariant()}";
        var storedName = $"{Guid.CreateVersion7():N}{safeExtension}";
        await File.WriteAllBytesAsync(Path.Combine(directory, storedName), bytes, cancellationToken);
        return storedName;
    }

    private string? ResolveStoredPath(string file)
    {
        var normalized = file.Replace('\\', '/').Trim().TrimStart('/');
        if (normalized.StartsWith("media/", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized["media/".Length..];
        }

        var segments = normalized.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length == 2
            && (string.Equals(segments[0], "quarantine", StringComparison.OrdinalIgnoreCase)
                || string.Equals(segments[0], "processed", StringComparison.OrdinalIgnoreCase)))
        {
            var directory = segments[0].Equals("quarantine", StringComparison.OrdinalIgnoreCase)
                ? MediaStorePath.QuarantinePath(configuration)
                : MediaStorePath.ProcessedPath(configuration);
            return Path.Combine(directory, Path.GetFileName(segments[1]));
        }

        if (segments.Length == 1)
        {
            return Path.Combine(MediaStorePath.Root(configuration), Path.GetFileName(segments[0]));
        }

        return null;
    }
}
