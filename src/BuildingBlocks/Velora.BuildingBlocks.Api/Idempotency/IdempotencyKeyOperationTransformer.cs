using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Documents the required <c>Idempotency-Key</c> header on operations protected by
/// <see cref="RequireIdempotencyKeyAttribute"/>, so the committed OpenAPI artifact (and any client
/// generated from it) reflects the real contract (ADR-022).
/// </summary>
public sealed class IdempotencyKeyOperationTransformer : IOpenApiOperationTransformer
{
    public Task TransformAsync(
        OpenApiOperation operation,
        OpenApiOperationTransformerContext context,
        CancellationToken cancellationToken)
    {
        var endpointMetadata = context.Description?.ActionDescriptor?.EndpointMetadata;
        var required = endpointMetadata is not null
            && endpointMetadata.OfType<RequireIdempotencyKeyAttribute>().Any();

        if (!required)
        {
            return Task.CompletedTask;
        }

        operation.Parameters ??= [];
        operation.Parameters.Add(new OpenApiParameter
        {
            Name = IdempotencyEndpointExtensions.HeaderName,
            In = ParameterLocation.Header,
            Required = true,
            Description = "Client-generated key for an idempotent retry; a same-key retry replays the original response (ADR-022).",
            Schema = new OpenApiSchema { Type = JsonSchemaType.String },
        });

        return Task.CompletedTask;
    }
}
