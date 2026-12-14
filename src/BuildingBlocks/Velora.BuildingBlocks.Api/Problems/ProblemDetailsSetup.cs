using System.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.Extensions.DependencyInjection;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Host wiring for the unified problem contract (ADR-020): every problem gets an
/// <c>instance</c> and a <c>traceId</c>, and the OpenAPI document advertises the
/// <c>code</c>/<c>traceId</c> extensions.
/// </summary>
public static class ProblemDetailsSetup
{
    /// <summary>Registers RFC 9457 problem details with the VELORA <c>traceId</c>/<c>instance</c> enrichment.</summary>
    public static IServiceCollection AddVeloraProblemDetails(this IServiceCollection services)
    {
        services.AddProblemDetails(options =>
        {
            options.CustomizeProblemDetails = context =>
            {
                context.ProblemDetails.Instance ??= context.HttpContext.Request.Path;

                // Prefer the OpenTelemetry trace id so a problem response can be joined with traces
                // and logs; fall back to the ASP.NET request id when tracing is off.
                context.ProblemDetails.Extensions[ProblemDetailsKeys.TraceId] =
                    Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
            };
        });

        return services;
    }

    /// <summary>Documents the VELORA problem extensions in the generated OpenAPI document.</summary>
    public static OpenApiOptions AddVeloraProblemSchema(this OpenApiOptions options)
    {
        options.AddSchemaTransformer<ProblemSchemaTransformer>();
        options.AddOperationTransformer<IdempotencyKeyOperationTransformer>();
        return options;
    }
}
