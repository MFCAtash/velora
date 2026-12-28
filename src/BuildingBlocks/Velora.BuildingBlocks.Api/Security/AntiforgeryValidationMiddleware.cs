using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Hosting;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Enforces antiforgery validation for minimal-API JSON endpoints as well as forms.
/// ASP.NET Core's <c>UseAntiforgery()</c> populates <see cref="IAntiforgeryValidationFeature"/>,
/// but minimal API JSON binding only checks it for form requests. Endpoints marked with
/// <see cref="IAntiforgeryMetadata.RequiresValidation"/> require <c>X-CSRF-TOKEN</c> + antiforgery
/// cookie on every unsafe verb, not only form posts. Shared by the public API and the Admin BFF.
/// </summary>
public sealed class AntiforgeryValidationMiddleware(RequestDelegate next, IAntiforgery antiforgery, IHostEnvironment environment)
{
    private static readonly HashSet<string> UnsafeMethods = new(StringComparer.OrdinalIgnoreCase)
    {
        HttpMethods.Post,
        HttpMethods.Put,
        HttpMethods.Patch,
        HttpMethods.Delete,
    };

    public async Task InvokeAsync(HttpContext context)
    {
        var endpoint = context.GetEndpoint();
        var metadata = endpoint?.Metadata.GetMetadata<IAntiforgeryMetadata>();

        if (metadata is not null && metadata.RequiresValidation && UnsafeMethods.Contains(context.Request.Method))
        {
            var validation = context.Features.Get<IAntiforgeryValidationFeature>();
            if (validation is not null)
            {
                // app.UseAntiforgery() already validated (POST/PUT/PATCH); read its verdict.
                if (!validation.IsValid)
                {
                    await RejectAsync(context);
                    return;
                }
            }
            else
            {
                // Unsafe verbs not covered by UseAntiforgery() (e.g. DELETE): validate here.
                try
                {
                    await antiforgery.ValidateRequestAsync(context);
                }
                catch (AntiforgeryValidationException)
                {
                    await RejectAsync(context);
                    return;
                }
                catch (InvalidOperationException exception) when (IsAntiforgeryRejected(exception))
                {
                    await RejectAsync(context);
                    return;
                }
            }
        }

        await next(context);
    }

    private static bool IsAntiforgeryRejected(InvalidOperationException exception) =>
        exception.Message.Contains("anti-forgery", StringComparison.OrdinalIgnoreCase)
        || exception.Message.Contains("antiforgery", StringComparison.OrdinalIgnoreCase)
        || exception.Message.Contains("CSRF", StringComparison.OrdinalIgnoreCase);

    private Task RejectAsync(HttpContext context)
    {
        var tokenEndpoint = context.Request.Path.StartsWithSegments("/admin")
            ? "/admin/antiforgery"
            : "/api/v1/auth/antiforgery";
        var problem = VeloraProblems.Build(
            StatusCodes.Status400BadRequest,
            "antiforgery.invalid",
            $"A valid antiforgery token is required. Fetch GET {tokenEndpoint} and send X-CSRF-TOKEN.",
            environment.IsDevelopment());

        return Results.Problem(problem).ExecuteAsync(context);
    }
}

public static class AntiforgeryValidationMiddlewareExtensions
{
    public static IApplicationBuilder UseVeloraAntiforgeryValidation(this IApplicationBuilder app) =>
        app.UseMiddleware<AntiforgeryValidationMiddleware>();
}
