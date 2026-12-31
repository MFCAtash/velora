using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Payments;
using Velora.Commerce.Infrastructure;

namespace Velora.Commerce.Api.Payments;

/// <summary>
/// MVP-1 hosted checkout: customers create/read their own payment intents (anti-IDOR, 404
/// semantics), finance reads intents and the reconciliation CSV, and the provider webhook is
/// anonymous but signature-verified, replay-protected and rate-limited. No card data touches
/// this API; the provider hosts the checkout page.
/// </summary>
public static class PaymentsEndpoints
{
    private const int MaxWebhookBytes = 64 * 1024;

    public static IEndpointRouteBuilder MapPaymentEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/payments")
            .WithTags("Commerce - Payments")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true));

        group.MapPost("/intents", async (
                CreatePaymentIntentInput input,
                IPaymentService payments,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Payment", "confirm");
                var result = await payments.CreateIntentAsync(
                    currentUser.UserId,
                    isStaff,
                    Actor(currentUser),
                    input,
                    cancellationToken);
                return result.ToCreatedResult(dto => $"/api/v1/commerce/payments/intents/{dto.Id}");
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CreatePaymentIntent")
            .Produces<PaymentIntentDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapGet("/me/intents", async (
                IPaymentService payments,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } userId) return Unauthorized();
                var result = await payments.ListMyIntentsAsync(userId, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListMyPaymentIntents")
            .Produces<IReadOnlyList<PaymentIntentDto>>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        group.MapGet("/intents/{id:guid}", async (
                Guid id,
                IPaymentService payments,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Payment", "read");
                var result = await payments.GetIntentAsync(id, currentUser.UserId, isStaff, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("GetPaymentIntent")
            .Produces<PaymentIntentDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/intents/{id:guid}/invoice.pdf", async (
                Guid id,
                IPaymentService payments,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Payment", "read");
                var result = await payments.RenderInvoicePdfAsync(id, currentUser.UserId, isStaff, cancellationToken);
                return result.ToHttpResult(bytes => TypedResults.File(bytes, "application/pdf", $"velora-invoice-{id:D}.pdf"));
            })
            .RequireAuthorization()
            .WithName("GetPaymentInvoicePdf")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/intents", async (
                IPaymentService payments,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "read");
                var result = await payments.ListIntentsAsync(cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListPaymentIntents")
            .Produces<IReadOnlyList<PaymentIntentDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/reconciliation.csv", async (
                IPaymentService payments,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "read");
                var result = await payments.ExportReconciliationCsvAsync(cancellationToken);
                if (result.IsFailure)
                {
                    return Results.Problem(VeloraProblems.Build(StatusCodes.Status400BadRequest, result.Error.Code, result.Error.Message, exposeInternalDetail: false));
                }

                var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(result.Value)).ToArray();
                return Results.File(bytes, "text/csv; charset=utf-8", "velora-payment-reconciliation.csv");
            })
            .RequireAuthorization("Velora.Finance")
            .WithName("ExportPaymentReconciliationCsv")
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/intents/{id:guid}/refund", async (
                Guid id,
                ManualPaymentActionInput input,
                IPaymentService payments,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "confirm");
                var result = await payments.MarkRefundedAsync(id, input, Actor(currentUser), cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization("Velora.Finance")
            .RequireIdempotencyKey()
            .WithName("RecordPaymentRefund")
            .Produces<PaymentIntentDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/intents/{id:guid}/dispute", async (
                Guid id,
                ManualPaymentActionInput input,
                IPaymentService payments,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "confirm");
                var result = await payments.MarkDisputedAsync(id, input, Actor(currentUser), cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization("Velora.Finance")
            .RequireIdempotencyKey()
            .WithName("RecordPaymentDispute")
            .Produces<PaymentIntentDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        // Provider webhook: anonymous (no session/cookie, so no CSRF token), authenticated by
        // HMAC signature over the raw body plus replay window, verified inside PaymentService.
        var webhooks = app.MapGroup("/api/v1/commerce/payments/webhooks")
            .WithTags("Commerce - Payments")
            .AllowAnonymous();

        webhooks.MapPost("/{provider}", async (
                string provider,
                HttpRequest request,
                IPaymentService payments,
                CancellationToken cancellationToken) =>
            {
                var bodyBytes = await ReadBoundedBodyAsync(request, MaxWebhookBytes, cancellationToken);
                if (bodyBytes is null)
                {
                    return Results.Problem(VeloraProblems.Build(
                        StatusCodes.Status413PayloadTooLarge,
                        "payment.webhook_too_large",
                        "Webhook payload exceeds the allowed size.",
                        exposeInternalDetail: false));
                }

                var rawBody = Encoding.UTF8.GetString(bodyBytes);
                var signatureHeaderName = string.Equals(provider, StripeCheckoutPaymentMethod.ProviderKey, StringComparison.OrdinalIgnoreCase)
                    ? StripeCheckoutPaymentMethod.SignatureHeaderName
                    : HmacPaymentWebhookVerifier.SignatureHeaderName;
                var signature = request.Headers[signatureHeaderName].ToString();
                var result = await payments.HandleWebhookAsync(provider, rawBody, signature, cancellationToken);
                if (result.IsFailure)
                {
                    if (result.Error.Code == "payment.webhook_not_configured")
                    {
                        return Results.Problem(VeloraProblems.Build(
                            StatusCodes.Status503ServiceUnavailable,
                            result.Error.Code,
                            "Payment webhook verification is not configured.",
                            exposeInternalDetail: false));
                    }

                    return result.ToHttpResult(_ => Results.NoContent());
                }

                var value = result.Value;
                return Results.Ok(new
                {
                    received = true,
                    eventId = value.EventId,
                    outcome = value.Outcome,
                    paymentIntentId = value.PaymentIntentId,
                    status = value.Status,
                });
            })
            .RequireRateLimiting("payment")
            .WithName("PaymentProviderWebhook")
            .Produces(StatusCodes.Status200OK)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        return app;
    }

    /// <summary>
    /// Reads the request body while enforcing a hard byte cap, even for chunked requests without a
    /// Content-Length header. Returns null when the body exceeds <paramref name="maxBytes"/>.
    /// </summary>
    private static async Task<byte[]?> ReadBoundedBodyAsync(HttpRequest request, int maxBytes, CancellationToken cancellationToken)
    {
        if (request.ContentLength is { } contentLength && contentLength > maxBytes)
        {
            return null;
        }

        using var buffer = new MemoryStream();
        var chunk = new byte[4096];
        while (true)
        {
            var read = await request.Body.ReadAsync(chunk.AsMemory(0, chunk.Length), cancellationToken);
            if (read == 0)
            {
                return buffer.ToArray();
            }

            if (buffer.Length + read > maxBytes)
            {
                return null;
            }

            buffer.Write(chunk, 0, read);
        }
    }

    private static ProblemHttpResult Unauthorized() =>
        TypedResults.Problem(VeloraProblems.Build(
            StatusCodes.Status401Unauthorized,
            "auth.required",
            "An authenticated caller is required.",
            exposeInternalDetail: false));

    private static string Actor(ICurrentUser currentUser) =>
        !string.IsNullOrWhiteSpace(currentUser.Email)
            ? currentUser.Email
            : currentUser.UserId?.ToString() ?? "customer";
}
