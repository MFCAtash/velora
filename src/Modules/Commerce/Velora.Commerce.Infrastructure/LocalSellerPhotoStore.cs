using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using Velora.Commerce.Application.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Private local storage for processed seller photos (I-20). Files are never served statically:
/// only the authorized photo endpoints read them. A production deployment can replace this port
/// with object storage behind the same interface.
/// </summary>
public sealed partial class LocalSellerPhotoStore : ISellerPhotoStore
{
    private readonly string _root;

    public LocalSellerPhotoStore(IConfiguration configuration)
        : this(ResolveRoot(configuration))
    {
    }

    public LocalSellerPhotoStore(string root)
    {
        if (string.IsNullOrWhiteSpace(root))
        {
            throw new ArgumentException("A seller photo root directory is required.", nameof(root));
        }

        _root = Path.GetFullPath(root);
    }

    public static string DefaultRoot =>
        Path.Combine(Directory.GetCurrentDirectory(), "artifacts", "private", "seller-submissions");

    public static string ResolveRoot(IConfiguration? configuration)
    {
        var configured = configuration?["Storage:SellerPhotosRoot"];
        return string.IsNullOrWhiteSpace(configured) ? DefaultRoot : Path.GetFullPath(configured);
    }

    public async Task<string> SaveAsync(byte[] webpBytes, CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(_root);
        var file = Guid.CreateVersion7().ToString("N") + ".webp";
        var path = SafePath(file);
        await File.WriteAllBytesAsync(path, webpBytes, cancellationToken);
        return file;
    }

    public async Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default)
    {
        if (!AssetFileRegex().IsMatch(file))
        {
            return null;
        }

        var path = SafePath(file);
        if (!File.Exists(path))
        {
            return null;
        }

        return await File.ReadAllBytesAsync(path, cancellationToken);
    }

    public Task DeleteAsync(string file, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!AssetFileRegex().IsMatch(file))
        {
            return Task.CompletedTask;
        }

        var path = SafePath(file);
        if (File.Exists(path))
        {
            File.Delete(path);
        }

        return Task.CompletedTask;
    }

    private string SafePath(string file)
    {
        var fullPath = Path.GetFullPath(Path.Combine(_root, file));
        if (!fullPath.StartsWith(_root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Invalid seller photo path.");
        }

        return fullPath;
    }

    [GeneratedRegex(@"^[a-f0-9]{32}\.webp$", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase)]
    private static partial Regex AssetFileRegex();
}
