using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Routing;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Application.FeatureFlags;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Decision;

namespace Velora.Catalog.Api.Decision;

/// <summary>
/// F6A decision-support read endpoints (ADR-037 data honesty). Every endpoint is gated by its
/// code-owned public feature flag on the server and fails closed with an indistinguishable 404
/// when the flag is missing, disabled, role-restricted or kill-switched. Responses carry explicit
/// assumptions, as-of timestamps and missing-data markers; no PII is read or returned.
/// </summary>
public static class DecisionEndpoints
{
    private const string Tag = "Catalog - Decision";
    private const string CompareFlag = "decision.compare";
    private const string TcoFlag = "decision.tco";
    private const string EvidenceFlag = "decision.evidence";
    private const string MarketPulseFlag = "decision.market-pulse";
    private const string CacheSeconds = "30";

    public static IEndpointRouteBuilder MapDecisionEndpoints(this IEndpointRouteBuilder app)
    {
        MapCalculators(app);
        MapEvidence(app);
        return app;
    }

    private static void MapCalculators(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog").WithTags(Tag);

        group.MapGet("/market-pulse", async (
                HttpContext http,
                GetMarketPulseHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, MarketPulseFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(new GetMarketPulseQuery(), cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("GetMarketPulse")
            .WithSummary("Public aggregate market pulse with k>=10 suppression, source/as-of/calculation-version metadata and missing-data markers (F6A, flag decision.market-pulse).")
            .Produces<MarketPulseDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        // Staff aggregate view (ADR-037): the same k>=10, non-identifying projection behind
        // `Catalog:read` + the `decision.market-pulse` flag. Raw listing rows, listing ids,
        // seller data and VINs are never exposed here either, and responses are never cacheable.
        group.MapGet("/admin/market-pulse", async (
                HttpContext http,
                GetMarketPulseHandler handler,
                IPublicFeatureFlagGate featureGate,
                IResourceAuthorization authorization,
                CancellationToken cancellationToken) =>
            {
                authorization.RequireAccess("Catalog", "read");
                var disabled = await RequirePublicFeatureAsync(http, featureGate, MarketPulseFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(new GetMarketPulseQuery(), cancellationToken);
                var response = Respond(http, result);
                http.Response.Headers.CacheControl = "no-store";
                return response;
            })
            .RequireAuthorization()
            .WithName("GetStaffMarketPulse")
            .WithSummary("Staff aggregate market pulse with the same k>=10 suppression and no raw/PII data (Catalog:read, flag decision.market-pulse).")
            .Produces<MarketPulseDto>()
            .ProducesProblem(StatusCodes.Status401Unauthorized)
            .ProducesProblem(StatusCodes.Status403Forbidden)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/tco/estimate", async (
                TcoEstimateRequest? request,
                HttpContext http,
                TcoEstimateHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, TcoFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                if (request is null || string.IsNullOrWhiteSpace(request.VehicleId))
                {
                    return Invalid(http, "decision.vehicle_id.required", "vehicleId is required.");
                }

                var result = await handler.HandleAsync(
                    new TcoEstimateQuery(request.VehicleId, ToAssumptions(request.Assumptions)),
                    cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("EstimateTco")
            .WithSummary("Five-year TCO estimate from catalogue facts and explicit caller assumptions (F6A, flag decision.tco).")
            .Produces<TcoResultDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/compare/summary", async (
                CompareSummaryRequest? request,
                HttpContext http,
                CompareSummaryHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, CompareFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                if (request is null)
                {
                    return Invalid(http, "decision.vehicles.count", "Provide between 2 and 4 vehicle ids.");
                }

                var result = await handler.HandleAsync(
                    new CompareSummaryQuery(request.VehicleIds, ToWeights(request.Weights)),
                    cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("GetCompareSummary")
            .WithSummary("Weighted head-to-head and scatter summary for 2-4 vehicles (F6A, flag decision.compare).")
            .Produces<CompareSummaryDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/compare/trim-finder", async (
                TrimFinderRequest? request,
                HttpContext http,
                TrimFinderHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, CompareFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                if (request?.Constraints is null)
                {
                    return Invalid(http, "decision.trim_finder.constraints", "constraints are required.");
                }

                var constraints = new DecisionCalculator.TrimConstraintsDto(
                    request.Constraints.MaxPrice,
                    request.Constraints.MinSeats,
                    request.Constraints.MinPowerHp,
                    request.Constraints.MaxLengthMm,
                    request.Constraints.Fuel ?? "any");
                var result = await handler.HandleAsync(
                    new TrimFinderQuery(request.VehicleIds, constraints),
                    cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("EvaluateTrimFinder")
            .WithSummary("Constraint-based trim finder with per-constraint failure reasons (F6A, flag decision.compare).")
            .Produces<DecisionCalculator.TrimFinderResultDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/compare/reverse-budget", async (
                ReverseBudgetRequest? request,
                HttpContext http,
                ReverseBudgetHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, CompareFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                if (request is null)
                {
                    return Invalid(http, "decision.reverse_budget.invalid", "Request body is required.");
                }

                var input = new DecisionCalculator.ReverseBudgetInputDto(
                    request.MonthlyPayment ?? 0m,
                    request.DownPayment ?? 0m,
                    request.AnnualRatePct ?? 0d,
                    request.Months ?? 60);
                var result = await handler.HandleAsync(new ReverseBudgetQuery(input), cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("ComputeReverseBudget")
            .WithSummary("Reverse budget: maximum vehicle price from a monthly payment, rate and term (F6A, flag decision.compare).")
            .Produces<DecisionCalculator.ReverseBudgetResultDto>()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static void MapEvidence(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/catalog/vehicles").WithTags(Tag);

        group.MapGet("/{id}/trust-signals", async (
                string id,
                HttpContext http,
                GetTrustSignalsHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, EvidenceFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(new GetTrustSignalsQuery(id), cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("GetVehicleTrustSignals")
            .WithSummary("Explainable trust signals for one vehicle with criteria and media counts (F6A, flag decision.evidence).")
            .Produces<DecisionCalculator.TrustExplanationDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapGet("/{id}/passport", async (
                string id,
                HttpContext http,
                GetVehiclePassportHandler handler,
                IPublicFeatureFlagGate featureGate,
                CancellationToken cancellationToken) =>
            {
                var disabled = await RequirePublicFeatureAsync(http, featureGate, EvidenceFlag, cancellationToken);
                if (disabled is not null)
                {
                    return disabled;
                }

                var result = await handler.HandleAsync(new GetVehiclePassportQuery(id), cancellationToken);
                return Respond(http, result);
            })
            .AllowAnonymous()
            .WithName("GetVehiclePassport")
            .WithSummary("Evidence passport projection from catalogue provenance and media (F6A, flag decision.evidence).")
            .Produces<EvidencePassportDto>()
            .ProducesProblem(StatusCodes.Status404NotFound);
    }

    private static IResult Respond<T>(HttpContext http, Result<T> result)
    {
        if (result.IsSuccess)
        {
            ApplyDecisionCacheControl(http);
        }
        else
        {
            http.Response.Headers.CacheControl = "no-store";
        }

        return result.ToHttpResult(value => TypedResults.Ok(value));
    }

    private static ProblemHttpResult Invalid(HttpContext http, string code, string message)
    {
        http.Response.Headers.CacheControl = "no-store";
        return ApiResultExtensions.Problem(Error.Validation(code, message));
    }

    /// <summary>
    /// Decision endpoints enforce their code-owned public flag on the server. Disabled,
    /// kill-switched, role-restricted or missing flags fail closed with an indistinguishable 404
    /// so a rollout or kill switch can never be bypassed by calling the API directly.
    /// </summary>
    private static async Task<IResult?> RequirePublicFeatureAsync(
        HttpContext http,
        IPublicFeatureFlagGate featureGate,
        string key,
        CancellationToken cancellationToken)
    {
        var userId = Guid.TryParse(http.User.FindFirstValue(ClaimTypes.NameIdentifier), out var parsed)
            ? parsed
            : (Guid?)null;
        var roles = http.User.FindAll(ClaimTypes.Role).Select(claim => claim.Value).ToArray();
        if (await featureGate.IsEnabledAsync(key, userId, roles, cancellationToken))
        {
            return null;
        }

        http.Response.Headers.CacheControl = "no-store";
        return ApiResultExtensions.Problem(Error.NotFound(
            "decision.feature_disabled",
            "This decision feature is not available."));
    }

    /// <summary>
    /// Anonymous callers may share the short public cache; authenticated callers are evaluated
    /// against role/rollout rules and therefore must never be served from a shared cache.
    /// </summary>
    private static void ApplyDecisionCacheControl(HttpContext http) =>
        http.Response.Headers.CacheControl = http.User.Identity?.IsAuthenticated == true
            ? $"private, max-age={CacheSeconds}"
            : $"public, max-age={CacheSeconds}";

    private static TcoAssumptions ToAssumptions(TcoAssumptionsRequest? request)
    {
        var defaults = new TcoAssumptions();
        return request is null
            ? defaults
            : new TcoAssumptions(
                request.AnnualKm ?? defaults.AnnualKm,
                request.Years ?? defaults.Years,
                request.FuelPricePerLiter ?? defaults.FuelPricePerLiter,
                request.ElectricityPricePerKwh ?? defaults.ElectricityPricePerKwh,
                request.InsuranceRatePct ?? defaults.InsuranceRatePct,
                request.MaintenancePerYear ?? defaults.MaintenancePerYear,
                request.InspectionPerYear ?? defaults.InspectionPerYear,
                request.ResaleRatePct ?? defaults.ResaleRatePct,
                request.RangePct ?? defaults.RangePct);
    }

    private static DecisionCalculator.DecisionWeights? ToWeights(DecisionWeightsRequest? request)
    {
        var defaults = new DecisionCalculator.DecisionWeights();
        return request is null
            ? null
            : new DecisionCalculator.DecisionWeights(
                request.Performance ?? defaults.Performance,
                request.Value ?? defaults.Value,
                request.Efficiency ?? defaults.Efficiency,
                request.Practicality ?? defaults.Practicality,
                request.Trust ?? defaults.Trust);
    }
}

public sealed record TcoEstimateRequest(string? VehicleId, TcoAssumptionsRequest? Assumptions = null);

public sealed record TcoAssumptionsRequest(
    double? AnnualKm = null,
    int? Years = null,
    double? FuelPricePerLiter = null,
    double? ElectricityPricePerKwh = null,
    double? InsuranceRatePct = null,
    double? MaintenancePerYear = null,
    double? InspectionPerYear = null,
    double? ResaleRatePct = null,
    double? RangePct = null);

public sealed record DecisionWeightsRequest(
    double? Performance = null,
    double? Value = null,
    double? Efficiency = null,
    double? Practicality = null,
    double? Trust = null);

public sealed record CompareSummaryRequest(
    string[]? VehicleIds,
    DecisionWeightsRequest? Weights = null);

public sealed record TrimConstraintsRequest(
    decimal? MaxPrice = null,
    int? MinSeats = null,
    double? MinPowerHp = null,
    int? MaxLengthMm = null,
    string? Fuel = null);

public sealed record TrimFinderRequest(string[]? VehicleIds, TrimConstraintsRequest? Constraints);

public sealed record ReverseBudgetRequest(
    decimal? MonthlyPayment = null,
    decimal? DownPayment = null,
    double? AnnualRatePct = null,
    int? Months = null);
