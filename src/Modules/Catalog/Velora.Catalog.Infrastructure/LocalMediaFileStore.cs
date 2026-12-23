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
        Path.Combine(Root(configuration), MediaStoragePath.Quarantine);

    public static string ProcessedPath(IConfiguration configuration) =>
        Path.Combine(Root(configuration), MediaStoragePath.Processed);
}

/// <summary>Local-filesystem media store for Development/tests (B-06). S3 replaces this in production.</summary>
public sealed class LocalMediaFileStore(IConfiguration configuration) : IMediaFileStore
{
    public Task<string> SaveQuarantineAsync(byte[] bytes, string extension, CancellationToken cancellationToken = default)
    {
        var safeExtension = MediaStoragePath.NormalizeUploadExtension(extension);
        return SaveAsync(MediaStorePath.QuarantinePath(configuration), bytes, safeExtension, cancellationToken);
    }

    public Task<string> SaveProcessedAsync(byte[] webpBytes, CancellationToken cancellationToken = default) =>
        SaveAsync(MediaStorePath.ProcessedPath(configuration), webpBytes, ".webp", cancellationToken);

    public string GetProcessedPublicUrl(string storedName)
    {
        if (!MediaStoragePath.IsSafeFileName(storedName))
        {
            throw new ArgumentException("Stored media name is invalid.", nameof(storedName));
        }

        return $"/media/{MediaStoragePath.Processed}/{storedName}";
    }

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
        string safeExtension,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(bytes);
        if (bytes.Length == 0)
        {
            throw new ArgumentException("Media content must not be empty.", nameof(bytes));
        }

        Directory.CreateDirectory(directory);
        var storedName = MediaStoragePath.NewStoredName(safeExtension);
        await File.WriteAllBytesAsync(Path.Combine(directory, storedName), bytes, cancellationToken);
        return storedName;
    }

    private string? ResolveStoredPath(string file)
    {
        var relative = MediaStoragePath.ResolveRelativePath(file);
        if (relative is null)
        {
            return null;
        }

        return Path.Combine(
            MediaStorePath.Root(configuration),
            relative.Replace('/', Path.DirectorySeparatorChar));
    }
}
