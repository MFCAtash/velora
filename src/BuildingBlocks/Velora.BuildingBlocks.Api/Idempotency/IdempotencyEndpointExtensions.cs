using Microsoft.AspNetCore.Builder;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Declares the idempotency contract on an endpoint (ADR-022): the request must carry an
/// <c>Idempotency-Key</c> header, a same-key retry replays the original response, and a same-key
/// request with a different body is a <c>409</c>.
/// </summary>
public static class IdempotencyEndpointExtensions
{
    /// <summary>Header that carries the client-generated idempotency key.</summary>
    public const string HeaderName = "Idempotency-Key";

    /// <summary>Response header set when a replay (not a fresh execution) produced the body.</summary>
    public const string ReplayedHeaderName = "Idempotency-Replayed";

    public static TBuilder RequireIdempotencyKey<TBuilder>(this TBuilder builder)
        where TBuilder : IEndpointConventionBuilder
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.WithMetadata(new RequireIdempotencyKeyAttribute());
        return builder;
    }
}
