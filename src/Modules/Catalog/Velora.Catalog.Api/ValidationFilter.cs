using FluentValidation;
using Microsoft.AspNetCore.Http;

namespace Velora.Catalog.Api;

/// <summary>
/// Runs the FluentValidation validator registered for <typeparamref name="T"/> before the endpoint body.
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
            return await next(context);
        }

        var validation = await validator.ValidateAsync(argument, context.HttpContext.RequestAborted);
        if (validation.IsValid)
        {
            return await next(context);
        }

        return TypedResults.ValidationProblem(validation.ToDictionary());
    }
}
