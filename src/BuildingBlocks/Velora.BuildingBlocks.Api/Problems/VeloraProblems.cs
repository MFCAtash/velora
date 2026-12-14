using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Single source of truth for RFC 9457 problem responses (ADR-020). Every module endpoint,
/// middleware and the global exception handler builds errors here, so the shape, the
/// status mapping and the no-leak policy stay identical everywhere.
/// </summary>
public static class VeloraProblems
{
    /// <summary>Maps a domain error kind to its HTTP status. Never falls through to 500 for auth errors.</summary>
    public static int StatusFor(ErrorType type) => type switch
    {
        ErrorType.Validation => StatusCodes.Status400BadRequest,
        ErrorType.Unauthorized => StatusCodes.Status401Unauthorized,
        ErrorType.Forbidden => StatusCodes.Status403Forbidden,
        ErrorType.NotFound => StatusCodes.Status404NotFound,
        ErrorType.Conflict => StatusCodes.Status409Conflict,
        _ => StatusCodes.Status500InternalServerError,
    };

    /// <summary>
    /// Builds a problem from any status/code/detail. A 5xx detail is replaced with a generic
    /// message unless <paramref name="exposeInternalDetail"/> is true (development only), so no
    /// internal text ever leaves the process in production.
    /// </summary>
    public static ProblemDetails Build(int status, string? code, string? detail, bool exposeInternalDetail)
    {
        var safeDetail = status >= StatusCodes.Status500InternalServerError && !exposeInternalDetail
            ? "An unexpected error occurred."
            : detail;

        var problem = new ProblemDetails
        {
            Type = string.IsNullOrWhiteSpace(code) ? null : $"{ProblemDetailsKeys.TypeBase}/{code}",
            Title = ReasonPhrases.GetReasonPhrase(status),
            Status = status,
            Detail = safeDetail,
        };

        if (!string.IsNullOrWhiteSpace(code))
        {
            problem.Extensions[ProblemDetailsKeys.Code] = code;
        }

        return problem;
    }

    /// <summary>Maps a domain <see cref="Error"/> to a problem. 5xx messages are never disclosed.</summary>
    public static ProblemDetails ForError(Error error)
    {
        ArgumentNullException.ThrowIfNull(error);
        return Build(StatusFor(error.Type), error.Code, error.Message, exposeInternalDetail: false);
    }
}
