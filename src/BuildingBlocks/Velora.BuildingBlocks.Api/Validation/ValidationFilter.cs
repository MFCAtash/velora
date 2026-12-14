using FluentValidation;
using Microsoft.AspNetCore.Http;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Runs the FluentValidation validator registered for <typeparamref name="T"/> before the endpoint
/// body. A failed validation becomes the standard RFC 9457 validation problem (<c>errors</c>),
/// enriched with <c>instance</c>/<c>traceId</c> by <see cref="ProblemDetailsSetup.AddVeloraProblemDetails"/>.
/// This is the single copy shared by every module (ADR-021) — previously duplicated in Catalog and Commerce.
/// </summary>
public sealed class ValidationFilter<T>(IValidator<T> validator) : IEndpointFilter where T : class
{
    public async ValueTask<object?> InvokeAsync(
        EndpointFilterInvocationContext context,
        EndpointFilterDelegate next)
    {
        var argument = context.Arguments.OfType<T>().FirstOrDefault();
        if (argument is null)
        {
            return await next(context).ConfigureAwait(false);
        }

        var validation = await validator.ValidateAsync(argument, context.HttpContext.RequestAborted)
            .ConfigureAwait(false);
        if (validation.IsValid)
        {
            return await next(context).ConfigureAwait(false);
        }

        return TypedResults.ValidationProblem(validation.ToDictionary());
    }
}
