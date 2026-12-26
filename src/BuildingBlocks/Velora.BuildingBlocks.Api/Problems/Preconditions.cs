using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Velora.BuildingBlocks.Api;

/// <summary>Result of evaluating an <c>If-Match</c> precondition against the current ETag (RFC 9110 §13.1.1).</summary>
public enum PreconditionOutcome
{
    /// <summary>No <c>If-Match</c> header was sent; callers that require optimistic concurrency return 428.</summary>
    Missing,

    /// <summary>The header matched the current ETag (or was <c>*</c>).</summary>
    Matched,

    /// <summary>The header did not match the current ETag; the write must be rejected with 412.</summary>
    Mismatch,
}

/// <summary>
/// Strong ETag / <c>If-Match</c> helpers shared by editable aggregates (F5B optimistic
/// concurrency, RFC 9110). Every module uses the same quoting and comparison rules so a stale
/// client can never silently overwrite another writer's change (last-write-wins is banned).
/// </summary>
public static class Preconditions
{
    /// <summary>Wraps a version token as a strong quoted ETag, e.g. <c>"article-7-3"</c>.</summary>
    public static string StrongETag(string token)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(token);
        return $"\"{token.Trim('"')}\"";
    }

    /// <summary>
    /// Evaluates <c>If-Match</c> using strong comparison. Weak tags (<c>W/"..."</c>) are rejected
    /// as mismatches, as required for state-changing requests.
    /// </summary>
    public static PreconditionOutcome EvaluateIfMatch(HttpRequest request, string currentETag)
    {
        ArgumentNullException.ThrowIfNull(request);
        ArgumentException.ThrowIfNullOrWhiteSpace(currentETag);

        var header = request.Headers.IfMatch.ToString();
        if (string.IsNullOrWhiteSpace(header))
        {
            return PreconditionOutcome.Missing;
        }

        foreach (var raw in header.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (raw == "*")
            {
                return PreconditionOutcome.Matched;
            }

            if (raw.StartsWith("W/", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (string.Equals(raw, currentETag, StringComparison.Ordinal))
            {
                return PreconditionOutcome.Matched;
            }
        }

        return PreconditionOutcome.Mismatch;
    }

    /// <summary>412 Precondition Failed problem (RFC 9457).</summary>
    public static IResult PreconditionFailed(string code = "precondition.failed", string? detail = null) =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status412PreconditionFailed,
            code,
            detail ?? "The resource was modified by another writer. Reload it and retry.",
            exposeInternalDetail: false));

    /// <summary>428 Precondition Required problem for mutations that require <c>If-Match</c>.</summary>
    public static IResult PreconditionRequired(string code = "precondition.required", string? detail = null) =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status428PreconditionRequired,
            code,
            detail ?? "This update requires an If-Match header with the current ETag.",
            exposeInternalDetail: false));
}
