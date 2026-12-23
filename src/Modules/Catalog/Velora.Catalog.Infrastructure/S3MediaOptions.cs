using Microsoft.Extensions.Configuration;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Non-secret configuration for the S3 media backend (<c>Media:S3</c>). Credentials are never
/// configuration values: the AWS SDK default chain resolves the ECS task role in AWS or
/// environment/profile credentials for a local S3-compatible endpoint.
/// </summary>
public sealed class S3MediaOptions
{
    public const string SectionName = "Media:S3";

    public string Bucket { get; set; } = string.Empty;

    public string Region { get; set; } = "eu-central-1";

    /// <summary>Optional custom S3-compatible endpoint (for example MinIO); empty uses AWS S3.</summary>
    public string ServiceUrl { get; set; } = string.Empty;

    public bool ForcePathStyle { get; set; }

    /// <summary>Optional key prefix without leading or trailing slashes.</summary>
    public string Prefix { get; set; } = string.Empty;

    /// <summary>Public CDN origin used to build processed-media URLs stored in the database.</summary>
    public string PublicBaseUrl { get; set; } = string.Empty;

    public static S3MediaOptions FromConfiguration(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var region = configuration[$"{SectionName}:Region"]?.Trim();
        return new S3MediaOptions
        {
            Bucket = configuration[$"{SectionName}:Bucket"]?.Trim() ?? string.Empty,
            Region = string.IsNullOrWhiteSpace(region) ? "eu-central-1" : region,
            ServiceUrl = configuration[$"{SectionName}:ServiceUrl"]?.Trim() ?? string.Empty,
            ForcePathStyle = bool.TryParse(
                configuration[$"{SectionName}:ForcePathStyle"], out var forcePathStyle) && forcePathStyle,
            Prefix = configuration[$"{SectionName}:Prefix"]?.Trim().Trim('/') ?? string.Empty,
            PublicBaseUrl = configuration[$"{SectionName}:PublicBaseUrl"]?.Trim().TrimEnd('/') ?? string.Empty,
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

        if (!IsAbsoluteHttpUrl(PublicBaseUrl))
        {
            problems.Add($"{SectionName}:PublicBaseUrl must be an absolute http(s) URL without query or fragment.");
        }

        if (!string.IsNullOrWhiteSpace(ServiceUrl) && !IsAbsoluteHttpUrl(ServiceUrl))
        {
            problems.Add($"{SectionName}:ServiceUrl must be empty or an absolute http(s) URL without query or fragment.");
        }

        if (!MediaStoragePath.IsValidPrefix(Prefix))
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
            "Invalid S3 media configuration:" + Environment.NewLine + "- " + string.Join(Environment.NewLine + "- ", problems));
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

        if (!IsLowerOrDigit(bucket[0]))
        {
            return false;
        }

        if (!IsLowerOrDigit(bucket[^1]))
        {
            return false;
        }

        foreach (var ch in bucket)
        {
            if (!IsLowerOrDigit(ch) && ch is not ('.' or '-'))
            {
                return false;
            }
        }

        return true;
    }

    private static bool IsValidRegion(string? region)
    {
        if (string.IsNullOrWhiteSpace(region) || region.Length > 32 || region[0] == '-' || region[^1] == '-')
        {
            return false;
        }

        foreach (var ch in region)
        {
            if (!IsLowerOrDigit(ch) && ch != '-')
            {
                return false;
            }
        }

        return true;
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
