using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Shared translation of domain results into HTTP responses (ADR-020). Keeps endpoint handlers
/// free of status-code logic and guarantees one problem shape across every module.
/// </summary>
public static class ApiResultExtensions
{
    /// <summary>Success becomes <c>204 No Content</c>; failure becomes a problem response.</summary>
    public static IResult ToHttpResult(this Result result) =>
        result.IsSuccess ? TypedResults.NoContent() : Problem(result.Error);

    /// <summary>Failure becomes a problem response; success is projected by <paramref name="onSuccess"/>.</summary>
    public static IResult ToHttpResult<T>(this Result<T> result, Func<T, IResult> onSuccess) =>
        result.IsSuccess ? onSuccess(result.Value) : Problem(result.Error);

    /// <summary>Failure becomes a problem response; success becomes <c>201 Created</c>.</summary>
    public static IResult ToCreatedResult<T>(this Result<T> result, Func<T, string> location) =>
        result.IsSuccess
            ? TypedResults.Created(location(result.Value), result.Value)
            : Problem(result.Error);

    /// <summary>The canonical problem response for a domain error.</summary>
    public static ProblemHttpResult Problem(Error error) => TypedResults.Problem(VeloraProblems.ForError(error));
}
