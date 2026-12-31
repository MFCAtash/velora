using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Enforces the durable idempotency contract (ADR-022) on endpoints marked with
/// <see cref="RequireIdempotencyKeyAttribute"/>. The key is reserved before the handler runs; an
/// identical retry replays the stored response, a different body is a <c>409</c>, and a request
/// that is still in flight is a <c>409</c> with <c>Retry-After</c>. The handler's response is
/// buffered and stored so the side effect runs at most once.
/// </summary>
/// <remarks>
/// Must run after authorization and antiforgery so a rejected request never reserves a key, and
/// after routing so <see cref="HttpContext.GetEndpoint"/> is populated.
/// </remarks>
public sealed class IdempotencyMiddleware(RequestDelegate next)
{
    private static readonly TimeSpan Ttl = TimeSpan.FromHours(24);

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.GetEndpoint()?.Metadata.GetMetadata<RequireIdempotencyKeyAttribute>() is null)
        {
            await next(context).ConfigureAwait(false);
            return;
        }

        var store = context.RequestServices.GetRequiredService<IIdempotencyStore>();

        var rawKey = context.Request.Headers[IdempotencyEndpointExtensions.HeaderName].ToString();
        if (string.IsNullOrWhiteSpace(rawKey))
        {
            await RejectAsync(
                context,
                StatusCodes.Status400BadRequest,
                "idempotency-key.required",
                $"The '{IdempotencyEndpointExtensions.HeaderName}' header is required for this request.").ConfigureAwait(false);
            return;
        }

        rawKey = rawKey.Trim();
        var requestHash = await HashRequestAsync(context).ConfigureAwait(false);
        // Scope the key to the authenticated subject so two users that happen to pick the same
        // Idempotency-Key can never replay each other's stored response (cross-tenant leak).
        var subject = context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous";
        var key = $"{context.Request.Method} {context.Request.Path}:{subject}:{rawKey}";

        var reservation = await store
            .TryReserveAsync(key, requestHash, Ttl, context.RequestAborted)
            .ConfigureAwait(false);

        switch (reservation.Outcome)
        {
            case IdempotencyOutcome.Replay:
                context.Response.Headers[IdempotencyEndpointExtensions.ReplayedHeaderName] = "true";
                await ReplayAsync(context, reservation).ConfigureAwait(false);
                return;
            case IdempotencyOutcome.Conflict:
                await RejectAsync(
                    context,
                    StatusCodes.Status409Conflict,
                    "idempotency-key.conflict",
                    $"Idempotency-Key '{rawKey}' was already used with a different request body.").ConfigureAwait(false);
                return;
            case IdempotencyOutcome.InProgress:
                context.Response.Headers.RetryAfter = "1";
                await RejectAsync(
                    context,
                    StatusCodes.Status409Conflict,
                    "idempotency-key.in-progress",
                    $"A request with Idempotency-Key '{rawKey}' is still being processed. Retry shortly.").ConfigureAwait(false);
                return;
        }

        await ExecuteAndStoreAsync(context, store, key, reservation.Fence).ConfigureAwait(false);
    }

    private async Task ExecuteAndStoreAsync(HttpContext context, IIdempotencyStore store, string key, string? fence)
    {
        var originalBody = context.Response.Body;
        using var buffer = new MemoryStream();
        context.Response.Body = buffer;

        string? body;
        int status;
        string? contentType;
        try
        {
            await next(context).ConfigureAwait(false);
            status = context.Response.StatusCode;
            contentType = context.Response.ContentType;
            body = await ReadBufferAsync(buffer).ConfigureAwait(false);
        }
        catch
        {
            context.Response.Body = originalBody;
            // Persist the release even if the client aborted: a retry must still be possible.
            await store.ReleaseAsync(key, fence, CancellationToken.None).ConfigureAwait(false);
            throw;
        }

        context.Response.Body = originalBody;

        // A 5xx is a transient failure: do not replay it, and let the caller retry the same key.
        // Never pass the request-aborted token here: the record must outlive a client disconnect so
        // a retry can replay the result (or re-run after a failure) instead of risking a duplicate.
        if (status >= StatusCodes.Status500InternalServerError)
        {
            await store.ReleaseAsync(key, fence, CancellationToken.None).ConfigureAwait(false);
        }
        else
        {
            await store.CompleteAsync(key, status, body, contentType, fence, CancellationToken.None).ConfigureAwait(false);
        }

        buffer.Position = 0;
        await buffer.CopyToAsync(originalBody, context.RequestAborted).ConfigureAwait(false);
    }

    private static async Task ReplayAsync(HttpContext context, IdempotencyReservation reservation)
    {
        context.Response.StatusCode = reservation.StatusCode ?? StatusCodes.Status200OK;
        if (!string.IsNullOrEmpty(reservation.ContentType))
        {
            context.Response.ContentType = reservation.ContentType;
        }

        if (!string.IsNullOrEmpty(reservation.Body))
        {
            await context.Response.WriteAsync(reservation.Body, context.RequestAborted).ConfigureAwait(false);
        }
    }

    private static async Task<string> ReadBufferAsync(MemoryStream buffer)
    {
        if (buffer.Length == 0)
        {
            return string.Empty;
        }

        buffer.Position = 0;
        using var reader = new StreamReader(buffer, Encoding.UTF8, detectEncodingFromByteOrderMarks: false, leaveOpen: true);
        return await reader.ReadToEndAsync().ConfigureAwait(false);
    }

    private static async Task<string> HashRequestAsync(HttpContext context)
    {
        var request = context.Request;
        request.EnableBuffering();

        using var sha = SHA256.Create();
        var prefix = Encoding.UTF8.GetBytes($"{request.Method} {request.Path}{request.QueryString}\n");
        sha.TransformBlock(prefix, 0, prefix.Length, null, 0);

        // Hash the whole body regardless of whether Content-Length is present (chunked requests),
        // so two different bodies can never share a hash. Streaming keeps memory bounded.
        request.Body.Position = 0;
        var buffer = new byte[81920];
        long total = 0;
        int read;
        while ((read = await request.Body.ReadAsync(buffer, context.RequestAborted).ConfigureAwait(false)) > 0)
        {
            total += read;
            sha.TransformBlock(buffer, 0, read, null, 0);
        }

        request.Body.Position = 0; // let the endpoint's model binder read the body again
        var lengthBytes = Encoding.UTF8.GetBytes($":{total}");
        sha.TransformBlock(lengthBytes, 0, lengthBytes.Length, null, 0);

        sha.TransformFinalBlock([], 0, 0);
        return Convert.ToHexString(sha.Hash!);
    }

    private static Task RejectAsync(HttpContext context, int status, string code, string detail)
    {
        var problem = VeloraProblems.Build(status, code, detail, exposeInternalDetail: false);
        return Results.Problem(problem).ExecuteAsync(context);
    }
}

/// <summary>Registers the idempotency middleware (ADR-022).</summary>
public static class IdempotencyMiddlewareExtensions
{
    public static IApplicationBuilder UseVeloraIdempotency(this IApplicationBuilder app) =>
        app.UseMiddleware<IdempotencyMiddleware>();
}
