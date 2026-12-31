using System.Net;
using Amazon.S3;
using Amazon.S3.Model;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// S3-backed media store (ADR-028). Quarantine objects stay private and are read by the API
/// through its task role; processed derivatives are served through the configured CDN origin.
/// </summary>
public sealed class S3MediaFileStore(IAmazonS3 s3, S3MediaOptions options) : IMediaFileStore, IMediaPresignedUploadStore
{
    private const string QuarantineCacheControl = "private, no-store";
    private const string ProcessedCacheControl = "public, max-age=31536000, immutable";

    public Task<PresignedMediaUpload> CreateQuarantineUploadUrlAsync(
        string extension,
        string contentType,
        TimeSpan lifetime,
        CancellationToken cancellationToken = default)
    {
        if (lifetime <= TimeSpan.Zero || lifetime > TimeSpan.FromMinutes(30))
        {
            throw new ArgumentOutOfRangeException(nameof(lifetime), "Presigned upload lifetime must be 1 second to 30 minutes.");
        }

        options.EnsureValid();
        var safeExtension = MediaStoragePath.NormalizeUploadExtension(extension);
        var storedName = MediaStoragePath.NewStoredName(safeExtension);
        var relative = $"{MediaStoragePath.Quarantine}/{storedName}";
        var canonicalContentType = MediaStoragePath.ContentTypeFor(safeExtension);
        if (!string.Equals(contentType, canonicalContentType, StringComparison.OrdinalIgnoreCase))
        {
            throw new ArgumentException("Content type does not match the upload extension.", nameof(contentType));
        }

        var request = new GetPreSignedUrlRequest
        {
            BucketName = options.Bucket,
            Key = BuildKey(relative),
            Verb = HttpVerb.PUT,
            Expires = DateTime.UtcNow.Add(lifetime),
            ContentType = canonicalContentType,
        };
        request.Headers.CacheControl = QuarantineCacheControl;

        var url = s3.GetPreSignedURL(request);
        // Some SDK builds always emit https for pre-signed URLs; keep a plain-http
        // S3-compatible endpoint (local MinIO/fake) reachable over the scheme it advertises.
        if (url.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            && options.ServiceUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
        {
            url = "http://" + url["https://".Length..];
        }

        var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Content-Type"] = canonicalContentType,
            ["Cache-Control"] = QuarantineCacheControl,
        };
        return Task.FromResult(new PresignedMediaUpload(
            storedName,
            $"/media/{relative}",
            url,
            "PUT",
            canonicalContentType,
            headers,
            DateTimeOffset.UtcNow.Add(lifetime)));
    }

    public async Task<string> SaveQuarantineAsync(
        byte[] bytes,
        string extension,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(bytes);
        options.EnsureValid();

        var safeExtension = MediaStoragePath.NormalizeUploadExtension(extension);
        var storedName = MediaStoragePath.NewStoredName(safeExtension);
        await PutAsync(
            $"{MediaStoragePath.Quarantine}/{storedName}",
            bytes,
            MediaStoragePath.ContentTypeFor(safeExtension),
            QuarantineCacheControl,
            cancellationToken);
        return storedName;
    }

    public async Task<string> SaveProcessedAsync(
        byte[] webpBytes,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(webpBytes);
        options.EnsureValid();

        const string extension = ".webp";
        var storedName = MediaStoragePath.NewStoredName(extension);
        await PutAsync(
            $"{MediaStoragePath.Processed}/{storedName}",
            webpBytes,
            MediaStoragePath.ContentTypeFor(extension),
            ProcessedCacheControl,
            cancellationToken);
        return storedName;
    }

    public string GetProcessedPublicUrl(string storedName)
    {
        if (!MediaStoragePath.IsSafeFileName(storedName))
        {
            throw new ArgumentException("Stored media name is invalid.", nameof(storedName));
        }

        options.EnsureValid();
        return $"{options.PublicBaseUrl}/{BuildKey($"{MediaStoragePath.Processed}/{storedName}")}";
    }

    public async Task<byte[]?> ReadAsync(string file, CancellationToken cancellationToken = default)
    {
        var relative = MediaStoragePath.ResolveRelativePath(file);
        if (relative is null)
        {
            return null;
        }

        options.EnsureValid();
        try
        {
            using var response = await s3.GetObjectAsync(
                new GetObjectRequest
                {
                    BucketName = options.Bucket,
                    Key = BuildKey(relative),
                },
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

    public async Task DeleteAsync(string file, CancellationToken cancellationToken = default)
    {
        var relative = MediaStoragePath.ResolveRelativePath(file);
        if (relative is null)
        {
            return;
        }

        options.EnsureValid();
        try
        {
            await s3.DeleteObjectAsync(
                new DeleteObjectRequest
                {
                    BucketName = options.Bucket,
                    Key = BuildKey(relative),
                },
                cancellationToken);
        }
        catch (AmazonS3Exception ex) when (IsNotFound(ex))
        {
            // Deleting an already-absent object is idempotent.
        }
    }

    private string BuildKey(string relativePath)
    {
        var safeRelative = MediaStoragePath.ResolveRelativePath(relativePath)
            ?? throw new ArgumentException("Media storage key is invalid.", nameof(relativePath));
        return string.IsNullOrEmpty(options.Prefix) ? safeRelative : $"{options.Prefix}/{safeRelative}";
    }

    private async Task PutAsync(
        string relativePath,
        byte[] bytes,
        string contentType,
        string cacheControl,
        CancellationToken cancellationToken)
    {
        if (bytes.Length == 0)
        {
            throw new ArgumentException("Media content must not be empty.", nameof(bytes));
        }

        var request = new PutObjectRequest
        {
            BucketName = options.Bucket,
            Key = BuildKey(relativePath),
            InputStream = new MemoryStream(bytes, writable: false),
            AutoCloseStream = true,
            ContentType = contentType,
            // The bucket enforces SSE-S3 by default (storage.tf); not sending an explicit
            // encryption header keeps the adapter compatible with S3-compatible endpoints.
            UseChunkEncoding = false,
            Headers =
            {
                CacheControl = cacheControl,
            },
        };

        await s3.PutObjectAsync(request, cancellationToken);
    }

    private static bool IsNotFound(AmazonS3Exception exception) =>
        exception.StatusCode == HttpStatusCode.NotFound
        || string.Equals(exception.ErrorCode, "NoSuchKey", StringComparison.OrdinalIgnoreCase)
        || string.Equals(exception.ErrorCode, "NotFound", StringComparison.OrdinalIgnoreCase);
}

/// <summary>Creates the real S3 client from non-secret options and the AWS default credential chain.</summary>
public static class S3MediaClientFactory
{
    public static IAmazonS3 Create(S3MediaOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        options.EnsureValid();
        return new AmazonS3Client(BuildConfig(options));
    }

    public static IAmazonS3 Create(S3MediaOptions options, Amazon.Runtime.AWSCredentials credentials)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(credentials);
        options.EnsureValid();
        return new AmazonS3Client(credentials, BuildConfig(options));
    }

    private static AmazonS3Config BuildConfig(S3MediaOptions options)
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
            // The SDK defaults pre-signed URLs to https regardless of the ServiceURL scheme;
            // local/on-prem S3-compatible endpoints served over plain http need this flag.
            config.UseHttp = options.ServiceUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase);
        }
        else
        {
            config.RegionEndpoint = Amazon.RegionEndpoint.GetBySystemName(options.Region);
        }

        return config;
    }
}
