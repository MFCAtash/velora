using System.Security.Cryptography;
using System.Text;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Strong ETag for cacheable GET responses + <c>If-None-Match</c> short-circuit (RFC 9110 §8.8.3).
/// Emits <c>ETag</c> + <c>Cache-Control</c>. Also emits <c>Surrogate-Key</c> for targeted CDN invalidation.
/// </summary>
public static class ETag
{
    public static string From(string payload, int maxAgeSeconds = 30, string? surrogateKey = null, HttpResponse? response = null)
    {
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(payload)));
        var etag = $"\"{hash}\"";

        if (response is not null)
        {
            response.Headers.ETag = etag;
            response.Headers.CacheControl = $"public, max-age={maxAgeSeconds}, must-revalidate";
            if (!string.IsNullOrWhiteSpace(surrogateKey))
            {
                response.Headers["Surrogate-Key"] = surrogateKey;
            }
        }

        return etag;
    }

    public static bool NotModified(HttpRequest request, string etag)
        => request.Headers.IfNoneMatch.ToString().Split(',', StringSplitOptions.TrimEntries).Contains(etag);
}

/// <summary>Extension to apply ETag + 304 handling to a cacheable result.</summary>
public static class HttpResponseETagExtensions
{
    public static IResult WithETag(this HttpContext http, string payload, int maxAgeSeconds = 30, string? surrogateKey = null, IResult? ok = null)
    {
        var etag = ETag.From(payload, maxAgeSeconds, surrogateKey, http.Response);
        return ETag.NotModified(http.Request, etag)
            ? Results.StatusCode(StatusCodes.Status304NotModified)
            : ok ?? Results.Text(payload, "application/json");
    }
}
