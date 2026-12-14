using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Adds the VELORA problem extensions (<c>code</c>, <c>traceId</c>) to the <see cref="ProblemDetails"/>
/// schema so the committed OpenAPI artifact reflects what the API actually returns (ADR-020).
/// </summary>
public sealed class ProblemSchemaTransformer : IOpenApiSchemaTransformer
{
    private static readonly OpenApiSchema NullableString =
        new() { Type = JsonSchemaType.String | JsonSchemaType.Null };

    public Task TransformAsync(
        OpenApiSchema schema,
        OpenApiSchemaTransformerContext context,
        CancellationToken cancellationToken)
    {
        if (context.JsonTypeInfo.Type == typeof(ProblemDetails) && schema.Properties is not null)
        {
            schema.Properties.TryAdd(ProblemDetailsKeys.Code, NullableString);
            schema.Properties.TryAdd(ProblemDetailsKeys.TraceId, NullableString);
        }

        return Task.CompletedTask;
    }
}
