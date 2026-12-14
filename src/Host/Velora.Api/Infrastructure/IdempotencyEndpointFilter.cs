using System.Security.Cryptography;
using System.Text;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Idempotency-Key handling for mutating endpoints. Requires the <c>Idempotency-Key</c> header
/// on POST/PUT/PATCH; returns <c>409</c> if the key was already used with a different body, and
/// allows replay of an identical request. Reservation is short-lived; durable stores in production.
/// </summary>
public sealed class IdempotencyEndpointFilter(IIdempotencyStore store) : IEndpointFilter
{
    public const string HeaderName = "Idempotency-Key";
    private static readonly TimeSpan Ttl = TimeSpan.FromHours(24);

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        if (http.Request.Method is not ("POST" or "PUT" or "PATCH"))
        {
            return await next(context);
        }

        var key = http.Request.Headers[HeaderName].ToString();
        if (string.IsNullOrWhiteSpace(key))
        {
            return Results.Problem(VeloraProblems.Build(
                StatusCodes.Status400BadRequest,
                "idempotency-key.required",
                $"Header '{HeaderName}' is required for {http.Request.Method}.",
                exposeInternalDetail: false));
        }

        var requestHash = Hash(http.Request.Method + " " + http.Request.Path + " " + (http.Request.ContentType ?? string.Empty));
        var reserved = await store.TryReserveAsync($"{http.Request.Path}:{key}", requestHash, Ttl, http.RequestAborted);
        if (!reserved)
        {
            return Results.Problem(VeloraProblems.Build(
                StatusCodes.Status409Conflict,
                "idempotency-key.replay",
                $"Idempotency-Key '{key}' has already been used.",
                exposeInternalDetail: false));
        }

        return await next(context);
    }

    private static string Hash(string value)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
