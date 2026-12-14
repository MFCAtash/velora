using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Makes rate-limit rejections speak the same RFC 9457 problem contract as every other failure
/// (ADR-021), instead of the framework's empty <c>429</c> body. Adds a <c>Retry-After</c> header
/// when the limiter exposes one, so clients can back off without guessing.
/// </summary>
public static class RateLimitProblemExtensions
{
    /// <summary>Stable machine code for a throttled request.</summary>
    public const string ExceededCode = "rate_limit.exceeded";

    /// <summary>Wires a uniform 429 problem onto a rate limiter's rejection path.</summary>
    public static RateLimiterOptions RejectWithVeloraProblem(this RateLimiterOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.OnRejected = async (context, cancellationToken) =>
        {
            if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            {
                context.HttpContext.Response.Headers.RetryAfter =
                    Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
            }

            var problem = VeloraProblems.Build(
                StatusCodes.Status429TooManyRequests,
                ExceededCode,
                "Too many requests. Retry after the indicated delay.",
                exposeInternalDetail: false);

            await Results.Problem(problem).ExecuteAsync(context.HttpContext).ConfigureAwait(false);
        };

        return options;
    }
}
