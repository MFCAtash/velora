using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.Commerce.Application.Sales;

namespace Velora.Commerce.Api.Sales;

/// <summary>
/// MVP-0 manual sales: purchase request -> verified quotation snapshot -> accept/reject,
/// plus minimal CRM + CSV. Staff actions require RBAC; per-user reads are owner-scoped
/// (anti-IDOR); no payments, no card data, no invented verification, no auto-publish.
/// </summary>
public static class SalesEndpoints
{
    public sealed record LostLeadInput(string? Reason);
    public sealed record AssignLeadInput(string AssignedTo);
    public sealed record FollowUpInput(DateTimeOffset FollowUpAt);
    public static IEndpointRouteBuilder MapSalesEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/commerce/sales")
            .WithTags("Commerce - Sales")
            .WithMetadata(new RequireAntiforgeryTokenAttribute(true)); // CSRF on unsafe verbs

        group.MapPost("/purchase-requests", async (
                CreatePurchaseRequestInput input,
                ISalesService sales,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                var result = await sales.CreatePurchaseRequestAsync(currentUser.UserId, input, cancellationToken);
                return result.ToCreatedResult(dto => $"/api/v1/commerce/sales/me/quotations?purchaseRequestId={dto.Id}");
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CreatePurchaseRequest")
            .Produces<PurchaseRequestDto>(StatusCodes.Status201Created)
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/me/quotations", async (
                ISalesService sales,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                if (currentUser.UserId is not { } userId) return Unauthorized();
                var result = await sales.ListMyQuotationsAsync(userId, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListMyQuotations")
            .Produces<IReadOnlyList<QuotationDto>>()
            .ProducesProblem(StatusCodes.Status401Unauthorized);

        // ---------------- Admin / CRM ----------------
        group.MapGet("/leads", async (
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.ListLeadsAsync(scope, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListSalesLeads")
            .Produces<IReadOnlyList<PurchaseRequestDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/leads/export.csv", async (
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.ListLeadsCsvAsync(scope, cancellationToken);
                if (result.IsFailure) return Results.Problem(VeloraProblems.Build(StatusCodes.Status400BadRequest, result.Error.Code, result.Error.Message, exposeInternalDetail: false));

                var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(result.Value)).ToArray();
                return Results.File(bytes, "text/csv; charset=utf-8", "velora-leads.csv");
            })
            .RequireAuthorization()
            .WithName("ExportSalesLeadsCsv")
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/leads/finance-export.csv", async (
                ISalesService sales,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "read");
                var result = await sales.ListFinanceConfirmationsCsvAsync(cancellationToken);
                if (result.IsFailure) return Results.Problem(VeloraProblems.Build(StatusCodes.Status400BadRequest, result.Error.Code, result.Error.Message, exposeInternalDetail: false));

                var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(result.Value)).ToArray();
                return Results.File(bytes, "text/csv; charset=utf-8", "velora-finance-confirmations.csv");
            })
            .RequireAuthorization("Velora.Finance")
            .WithName("ExportFinanceConfirmationsCsv")
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/leads/{id:guid}/activities", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.ListCrmActivitiesAsync(id, scope, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListSalesCrmActivities")
            .Produces<IReadOnlyList<CrmActivityDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/leads/{id:guid}/contacted", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.MarkContactedAsync(id, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("MarkSalesLeadContacted")
            .Produces<PurchaseRequestDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/leads/{id:guid}/lost", async (
                Guid id,
                LostLeadInput? input,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.MarkLostAsync(id, Actor(currentUser), input?.Reason, scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("MarkSalesLeadLost")
            .Produces<PurchaseRequestDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/leads/{id:guid}/closed", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.MarkClosedAsync(id, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("MarkSalesLeadClosed")
            .Produces<PurchaseRequestDto>()
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/leads/{id:guid}/assign", async (
                Guid id,
                AssignLeadInput input,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.AssignLeadAsync(id, Actor(currentUser), input.AssignedTo, scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("AssignSalesLead")
            .Produces<PurchaseRequestDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/leads/{id:guid}/follow-up", async (
                Guid id,
                FollowUpInput input,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: true);
                var result = await sales.ScheduleFollowUpAsync(id, Actor(currentUser), input.FollowUpAt, scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("ScheduleSalesLeadFollowUp")
            .Produces<PurchaseRequestDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/leads/{id:guid}/quotations", async (
                Guid id,
                CreateQuotationInput input,
                ISalesService sales,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Quotation", "create");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.CreateQuotationAsync(id, input, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("CreateQuotation")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/quotations", async (
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Quotation", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.ListQuotationsAsync(scope, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListQuotations")
            .Produces<IReadOnlyList<QuotationDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/finance-quotations", async (
                ISalesService sales,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "read");
                var result = await sales.ListQuotationsAsync(SalesActorScope.Unrestricted, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization("Velora.Finance")
            .WithName("ListFinanceQuotations")
            .Produces<IReadOnlyList<QuotationDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        // ---------------- Finance proof (private, staff-only) ----------------
        group.MapPost("/finance-proof", async (
                IFormFile file,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                _ = currentUser;
                authorization.RequireAccess("Payment", "confirm");
                if (file is null || !SalesProofStorage.IsAllowed(file))
                {
                    return Results.Problem(VeloraProblems.Build(
                        StatusCodes.Status400BadRequest,
                        "finance_proof.invalid",
                        "Upload a PDF, JPEG, or PNG proof file up to 5 MB. Card data is never accepted.",
                        exposeInternalDetail: false));
                }

                var assetId = await SalesProofStorage.SaveAsync(file, cancellationToken);
                return Results.Ok(new { proofAssetId = assetId, contentType = file.ContentType, sizeBytes = file.Length });
            })
            .RequireAuthorization("Velora.Finance")
            .WithName("UploadFinanceProof")
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/finance-proof/{assetId}", (string assetId, IResourceAuthorization authorization) =>
            {
                authorization.RequireAccess("Payment", "read");
                if (!SalesProofStorage.TryGetPath(assetId, out var path, out var contentType))
                {
                    return Results.NotFound();
                }

                return Results.File(path, contentType, assetId);
            })
            .RequireAuthorization("Velora.Finance")
            .WithName("DownloadFinanceProof")
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status403Forbidden);

        // ---------------- Owner / staff reads + respond ----------------
        group.MapGet("/quotations/{id:guid}", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Quotation", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.GetQuotationAsync(id, currentUser.UserId, isStaff, scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("GetQuotation")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/quotations/{id:guid}/document.html", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Quotation", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.RenderQuotationDocumentHtmlAsync(id, currentUser.UserId, isStaff, scope, cancellationToken);
                return result.ToHttpResult(html => Results.Content(html, "text/html; charset=utf-8"));
            })
            .RequireAuthorization()
            .WithName("GetQuotationDocumentHtml")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/quotations/{id:guid}/document.pdf", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Quotation", "read");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.RenderQuotationDocumentPdfAsync(id, currentUser.UserId, isStaff, scope, cancellationToken);
                return result.ToHttpResult(bytes => TypedResults.File(bytes, "application/pdf", $"velora-quotation-{id}.pdf"));
            })
            .RequireAuthorization()
            .WithName("GetQuotationDocumentPdf")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/quotations/{id:guid}/accept", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Quotation", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.AcceptQuotationAsync(id, currentUser.UserId, isStaff, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("AcceptQuotation")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/quotations/{id:guid}/reject", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var isStaff = authorization.CanAccess("Quotation", "update");
                var scope = Scope(authorization, currentUser, leadOrOrderRead: false);
                var result = await sales.RejectQuotationAsync(id, currentUser.UserId, isStaff, Actor(currentUser), scope, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .RequireIdempotencyKey()
            .WithName("RejectQuotation")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        group.MapPost("/quotations/{id:guid}/confirm-finance", async (
                Guid id,
                ConfirmFinanceInput? input,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Payment", "confirm");
                if (input is null)
                {
                    return Results.Problem(VeloraProblems.Build(
                        StatusCodes.Status400BadRequest,
                        "quotation.finance_required",
                        "Request body required.",
                        exposeInternalDetail: false));
                }

                if (!string.IsNullOrWhiteSpace(input.ProofAssetId)
                    && !SalesProofStorage.TryGetPath(input.ProofAssetId, out _, out _))
                {
                    return Results.Problem(VeloraProblems.Build(
                        StatusCodes.Status400BadRequest,
                        "finance_proof.not_found",
                        "Uploaded proof asset was not found.",
                        exposeInternalDetail: false));
                }

                var result = await sales.ConfirmFinanceAsync(id, input, Actor(currentUser), currentUser.UserId, cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization("Velora.Finance")
            .RequireIdempotencyKey()
            .WithName("ConfirmFinance")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }

    /// <summary>
    /// Restricts SalesAgent-only callers to leads/quotations/orders assigned to them. Managers,
    /// Admin and (for leads/orders) Support receive the unrestricted scope. Quotation endpoints pass
    /// <paramref name="leadOrOrderRead"/> = false because Support has no quotation grant.
    /// </summary>
    private static SalesActorScope Scope(IResourceAuthorization authorization, ICurrentUser currentUser, bool leadOrOrderRead)
    {
        var unrestricted = authorization.IsInRole("Admin")
            || authorization.IsInRole("SalesManager")
            || (leadOrOrderRead && authorization.IsInRole("Support"));
        return new SalesActorScope(currentUser.UserId, currentUser.Email, RestrictedToAssigned: !unrestricted);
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
            : currentUser.UserId?.ToString() ?? "staff";
}
