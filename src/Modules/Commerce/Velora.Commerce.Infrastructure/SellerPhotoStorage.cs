using System.Net;
using System.Text.RegularExpressions;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Configuration;
using Velora.Commerce.Application.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

/// <summary>Private seller-photo storage backend selected by <c>Storage:SellerPhotosProvider</c>.</summary>
public enum SellerPhotoStorageProvider
{
    Local,
    S3,
}

/// <summary>Reads and validates the seller-photo storage backend selection (fail-closed).</summary>
public static class SellerPhotoStorage
{
    public const string ConfigurationKey = "Storage:SellerPhotosProvider";

    public static SellerPhotoStorageProvider ResolveProvider(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var configured = configuration[ConfigurationKey]?.Trim();
        if (string.IsNullOrEmpty(configured)
            || configured.Equals("Local", StringComparison.OrdinalIgnoreCase))
        {
            return SellerPhotoStorageProvider.Local;
        }

        if (configured.Equals("S3", StringComparison.OrdinalIgnoreCase))
        {
            return SellerPhotoStorageProvider.S3;
        }

        throw new InvalidOperationException(
            $"Unsupported {ConfigurationKey} '{configured}'. Supported values are 'Local' and 'S3'.");
    }

    public static bool UsesS3(IConfiguration configuration) =>
        ResolveProvider(configuration) == SellerPhotoStorageProvider.S3;
}

/// <summary>
/// Non-secret configuration for private seller-photo object storage (<c>Storage:SellerPhotosS3</c>).
/// Credentials are never configuration values: the AWS SDK default chain resolves the ECS task
/// role in AWS or environment/profile credentials for a local S3-compatible endpoint.
/// </summary>
public sealed class SellerPhotoS3Options
{
    public const string SectionName = "Storage:SellerPhotosS3";

    public string Bucket { get; set; } = string.Empty;

    public string Region { get; set; } = "eu-central-1";

    /// <summary>Optional custom S3-compatible endpoint (for example MinIO); empty uses AWS S3.</summary>
    public string ServiceUrl { get; set; } = string.Empty;

    public bool ForcePathStyle { get; set; }

    /// <summary>Optional key prefix without leading or trailing slashes.</summary>
    public string Prefix { get; set; } = string.Empty;

    public static SellerPhotoS3Options FromConfiguration(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var region = configuration[$"{SectionName}:Region"]?.Trim();
        return new SellerPhotoS3Options
        {
            Bucket = configuration[$"{SectionName}:Bucket"]?.Trim() ?? string.Empty,
            Region = string.IsNullOrWhiteSpace(region) ? "eu-central-1" : region,
            ServiceUrl = configuration[$"{SectionName}:ServiceUrl"]?.Trim() ?? string.Empty,
            ForcePathStyle = bool.TryParse(
                configuration[$"{SectionName}:ForcePathStyle"], out var forcePathStyle) && forcePathStyle,
            Prefix = configuration[$"{SectionName}:Prefix"]?.Trim().Trim('/') ?? string.Empty,
        };
    }

    public IReadOnlyList<string> Validate()
    {
        var problems = new List<string>();

        if (!IsValidBucketName(Bucket))
        {
            problems.Add($"{SectionName}:Bucket must be a valid lowercase S3 bucket name.");
        }

        if (!IsValidRegion(Region))
        {
            problems.Add($"{SectionName}:Region must be a lowercase AWS region code such as eu-central-1.");
        }

        if (!string.IsNullOrWhiteSpace(ServiceUrl) && !IsAbsoluteHttpUrl(ServiceUrl))
        {
            problems.Add($"{SectionName}:ServiceUrl must be empty or an absolute http(s) URL without query or fragment.");
        }

        if (!IsValidPrefix(Prefix))
        {
            problems.Add($"{SectionName}:Prefix must be empty or slash-separated segments using only letters, digits, '.', '_' and '-'.");
        }

        return problems;
    }

    public void EnsureValid()
    {
        var problems = Validate();
        if (problems.Count == 0)
        {
            return;
        }

        throw new InvalidOperationException(
            "Invalid seller photo S3 configuration:" + Environment.NewLine + "- "
            + string.Join(Environment.NewLine + "- ", problems));
    }

    private static bool IsValidBucketName(string bucket)
    {
        if (bucket.Length is < 3 or > 63
            || bucket.Contains("..", StringComparison.Ordinal)
            || bucket.Contains(".-", StringComparison.Ordinal)
            || bucket.Contains("-.", StringComparison.Ordinal))
        {
            return false;
        }

        if (!IsLowerOrDigit(bucket[0]) || !IsLowerOrDigit(bucket[^1]))
        {
            return false;
        }

        return bucket.All(ch => IsLowerOrDigit(ch) || ch is '.' or '-');
    }

    private static bool IsValidRegion(string? region)
    {
        if (string.IsNullOrWhiteSpace(region) || region.Length > 32 || region[0] == '-' || region[^1] == '-')
        {
            return false;
        }

        return region.All(ch => IsLowerOrDigit(ch) || ch == '-');
    }

    private static bool IsValidPrefix(string? prefix)
    {
        if (string.IsNullOrEmpty(prefix))
        {
            return true;
        }

        if (prefix.Length > 128 || prefix.StartsWith('/') || prefix.EndsWith('/'))
        {
            return false;
        }

        return prefix.Split('/').All(segment =>
            segment.Length > 0
            && segment is not ("." or "..")
            && segment.All(ch => char.IsAsciiLetterOrDigit(ch) || ch is '.' or '_' or '-'));
    }

    private static bool IsLowerOrDigit(char ch) =>
        ch is >= 'a' and <= 'z' || char.IsAsciiDigit(ch);

    private static bool IsAbsoluteHttpUrl(string? value)
    {
        if (!Uri.TryCreate(value, UriKind.Absolute, out var uri)
            || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            || string.IsNullOrWhiteSpace(uri.Host)
            || !string.IsNullOrEmpty(uri.UserInfo)
            || !string.IsNullOrEmpty(uri.Query)
            || !string.IsNullOrEmpty(uri.Fragment))
        {
            return false;
        }

        return true;
    }
}

/// <summary>
/// Thin object-client abstraction over S3-compatible storage so the private seller-photo store
/// can be unit tested without a real bucket or network calls.
/// </summary>
public interface ISellerPhotoObjectClient
{
    Task PutAsync(
        string key,
        byte[] bytes,
        string contentType,
        string cacheControl,
        CancellationToken cancellationToken = default);

    /// <summary>Returns the object bytes, or <c>null</c> when the key does not exist.</summary>
    Task<byte[]?> GetAsync(string key, CancellationToken cancellationToken = default);

    Task DeleteAsync(string key, CancellationToken cancellationToken = default);
}

/// <summary>Creates the real S3 client from non-secret options and the AWS default credential chain.</summary>
public static class SellerPhotoS3ClientFactory
{
    public static IAmazonS3 CreateClient(SellerPhotoS3Options options)
    {
        ArgumentNullException.ThrowIfNull(options);
        options.EnsureValid();
        return new AmazonS3Client(BuildConfig(options));
    }

    public static ISellerPhotoObjectClient Create(SellerPhotoS3Options options)
    {
        ArgumentNullException.ThrowIfNull(options);
        options.EnsureValid();
        var s3 = new AmazonS3Client(BuildConfig(options));
        return new BucketBoundSellerPhotoObjectClient(s3, options.Bucket);
    }

    private static AmazonS3Config BuildConfig(SellerPhotoS3Options options)
    {
        var config = new AmazonS3Config
        {
            ForcePathStyle = options.ForcePathStyle,
        };

        // RegionEndpoint and ServiceURL are mutually exclusive in the AWS SDK. Custom
        // endpoints (MinIO/fake S3) still need a signing region for SigV4.
        if (!string.IsNullOrWhiteSpace(options.ServiceUrl))
        {
            config.ServiceURL = options.ServiceUrl;
            config.AuthenticationRegion = options.Region;
        }
        else
        {
            config.RegionEndpoint = Amazon.RegionEndpoint.GetBySystemName(options.Region);
        }

        return config;
    }
}

/// <summary>
/// Binds the bucket from validated options so the object client never derives a bucket name
/// from caller input.
/// </summary>
internal sealed class BucketBoundSellerPhotoObjectClient(IAmazonS3 s3, string bucket) : ISellerPhotoObjectClient
{
    public async Task PutAsync(
        string key,
        byte[] bytes,
        string contentType,
        string cacheControl,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(bytes);
        var request = new PutObjectRequest
        {
            BucketName = bucket,
            Key = key,
            InputStream = new MemoryStream(bytes, writable: false),
            AutoCloseStream = true,
            ContentType = contentType,
            UseChunkEncoding = false,
            Headers =
            {
                CacheControl = cacheControl,
            },
        };
        await s3.PutObjectAsync(request, cancellationToken);
    }

    public async Task<byte[]?> GetAsync(string key, CancellationToken cancellationToken = default)
    {
        try
        {
            using var response = await s3.GetObjectAsync(
                new GetObjectRequest { BucketName = bucket, Key = key },
                cancellationToken);
            using var memory = new MemoryStream();
            await response.ResponseStream.CopyToAsync(memory, cancellationToken);
            return memory.ToArray();
        }
        catch (AmazonS3Exception ex) when (IsNotFound(ex))
        {
            return null;
        }
    }

    public async Task DeleteAsync(string key, CancellationToken cancellationToken = default)
    {
        try
        {
            await s3.DeleteObjectAsync(
                new DeleteObjectRequest { BucketName = bucket, Key = key },
                cancellationToken);
        }
        catch (AmazonS3Exception ex) when (IsNotFound(ex))
        {
            // Deleting an already-absent object is idempotent.
        }
    }

    private static bool IsNotFound(AmazonS3Exception exception) =>
        exception.StatusCode == HttpStatusCode.NotFound
        || string.Equals(exception.ErrorCode, "NoSuchKey", StringComparison.OrdinalIgnoreCase)
        || string.Equals(exception.ErrorCode, "NotFound", StringComparison.OrdinalIgnoreCase);
}

/// <summary>
/// S3-compatible private object store for processed seller photos (I-20). Objects are never
/// public: only the authorized Commerce photo endpoints read them through the task role. The
/// same generated filename contract as <see cref="LocalSellerPhotoStore"/> is enforced so
/// caller-controlled references cannot traverse or address arbitrary keys.
/// </summary>
public sealed partial class S3SellerPhotoStore(ISellerPhotoObjectClient client, SellerPhotoS3Options options)
    : ISellerPhotoStore
{
    public async Task<string> SaveAsync(byte[] webpBytes, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(webpBytes);
        options.EnsureValid();
        if (webpBytes.Length == 0)
        {
            throw new ArgumentException("Seller photo content must not be empty.", nameof(webpBytes));
        }

        var file = Guid.CreateVersion7().ToString("N") + ".webp";
        await client.PutAsync(
            BuildKey(file),
            webpBytes,
            "image/webp",
            "private, no-store",
            cancellationToken);
        return file;
    }

    public async Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default)
    {
        if (!AssetFileRegex().IsMatch(file))
        {
            return null;
        }

        options.EnsureValid();
        return await client.GetAsync(BuildKey(file), cancellationToken);
    }

    public Task DeleteAsync(string file, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (!AssetFileRegex().IsMatch(file))
        {
            return Task.CompletedTask;
        }

        options.EnsureValid();
        return client.DeleteAsync(BuildKey(file), cancellationToken);
    }

    public string BuildKey(string file)
    {
        if (!AssetFileRegex().IsMatch(file))
        {
            throw new ArgumentException("Invalid seller photo file name.", nameof(file));
        }

        return string.IsNullOrEmpty(options.Prefix) ? file : $"{options.Prefix}/{file}";
    }

    [GeneratedRegex(@"^[a-f0-9]{32}\.webp$", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase)]
    private static partial Regex AssetFileRegex();
}
