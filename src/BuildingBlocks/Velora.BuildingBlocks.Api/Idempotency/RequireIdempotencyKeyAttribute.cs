namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Marks a mutating endpoint that requires an <c>Idempotency-Key</c> header (ADR-022). Applied with
/// <see cref="IdempotencyEndpointExtensions.RequireIdempotencyKey{TBuilder}"/> and enforced by
/// <see cref="IdempotencyMiddleware"/>.
/// </summary>
[AttributeUsage(AttributeTargets.Method, AllowMultiple = false, Inherited = true)]
public sealed class RequireIdempotencyKeyAttribute : Attribute;
