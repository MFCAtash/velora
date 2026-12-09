using System.Text;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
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
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "read");
                var result = await sales.ListLeadsAsync(cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListSalesLeads")
            .Produces<IReadOnlyList<PurchaseRequestDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/leads/export.csv", async (
                ISalesService sales,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "read");
                var result = await sales.ListLeadsCsvAsync(cancellationToken);
                if (result.IsFailure) return Results.Problem(title: result.Error.Code, detail: result.Error.Message, statusCode: 400);

                var bytes = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(result.Value)).ToArray();
                return Results.File(bytes, "text/csv; charset=utf-8", "velora-leads.csv");
            })
            .RequireAuthorization()
            .WithName("ExportSalesLeadsCsv")
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapGet("/leads/{id:guid}/activities", async (
                Guid id,
                ISalesService sales,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Lead", "read");
                var result = await sales.ListCrmActivitiesAsync(id, cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListSalesCrmActivities")
            .Produces<IReadOnlyList<CrmActivityDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        group.MapPost("/leads/{id:guid}/quotations", async (
                Guid id,
                CreateQuotationInput input,
                ISalesService sales,
                IResourceAuthorization authorization,
                ICurrentUser currentUser,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Quotation", "create");
                var result = await sales.CreateQuotationAsync(id, input, Actor(currentUser), cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("CreateQuotation")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/quotations", async (
                ISalesService sales,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Quotation", "read");
                var result = await sales.ListQuotationsAsync(cancellationToken);
                return result.ToHttpResult(items => TypedResults.Ok(items));
            })
            .RequireAuthorization()
            .WithName("ListQuotations")
            .Produces<IReadOnlyList<QuotationDto>>()
            .ProducesProblem(StatusCodes.Status403Forbidden);

        // ---------------- Owner / staff reads + respond ----------------
        group.MapGet("/quotations/{id:guid}", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var result = await sales.GetQuotationAsync(id, currentUser.UserId, IsStaff(authorization), cancellationToken);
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
                var result = await sales.RenderQuotationDocumentHtmlAsync(id, currentUser.UserId, IsStaff(authorization), cancellationToken);
                return result.ToHttpResult(html => Results.Content(html, "text/html; charset=utf-8"));
            })
            .RequireAuthorization()
            .WithName("GetQuotationDocumentHtml")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/quotations/{id:guid}/accept", async (
                Guid id,
                ISalesService sales,
                ICurrentUser currentUser,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                var result = await sales.AcceptQuotationAsync(id, currentUser.UserId, IsStaff(authorization), Actor(currentUser), cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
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
                var result = await sales.RejectQuotationAsync(id, currentUser.UserId, IsStaff(authorization), Actor(currentUser), cancellationToken);
                return result.ToHttpResult(dto => TypedResults.Ok(dto));
            })
            .RequireAuthorization()
            .WithName("RejectQuotation")
            .Produces<QuotationDto>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }

    private static bool IsStaff(IResourceAuthorization authorization) =>
        authorization.CanAccess("Lead", "read"); // customers never hold this grant; any granting caller here is staff

    private static ProblemHttpResult Unauthorized() =>
        TypedResults.Problem(
            title: "auth.required",
            detail: "An authenticated caller is required.",
            statusCode: StatusCodes.Status401Unauthorized);

    private static string Actor(ICurrentUser currentUser) =>
        !string.IsNullOrWhiteSpace(currentUser.Email)
            ? currentUser.Email
            : currentUser.UserId?.ToString() ?? "staff";
}
