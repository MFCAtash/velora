using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Application.Decision;

/// <summary>Shared loader that resolves public vehicles into honest decision facts.</summary>
internal static class DecisionVehicleLoader
{
    public static async Task<Result<IReadOnlyList<DecisionVehicleFacts>>> LoadAsync(
        IVehicleRepository repository,
        IReadOnlyList<string>? rawIds,
        int min,
        int max,
        CancellationToken cancellationToken)
    {
        var ids = (rawIds ?? [])
            .Where(id => !string.IsNullOrWhiteSpace(id))
            .Select(id => id.Trim())
            .ToArray();
        if (ids.Length < min || ids.Length > max)
        {
            return Result.Failure<IReadOnlyList<DecisionVehicleFacts>>(Error.Validation(
                "decision.vehicles.count",
                $"Provide between {min} and {max} vehicle ids."));
        }

        if (ids.Distinct(StringComparer.Ordinal).Count() != ids.Length)
        {
            return Result.Failure<IReadOnlyList<DecisionVehicleFacts>>(Error.Validation(
                "decision.vehicles.duplicate",
                "Vehicle ids must be unique."));
        }

        var facts = new List<DecisionVehicleFacts>(ids.Length);
        foreach (var id in ids)
        {
            var vehicle = await repository.GetPublicByIdAsync(id, cancellationToken);
            if (vehicle is null)
            {
                return Result.Failure<IReadOnlyList<DecisionVehicleFacts>>(
                    VehicleNotFound(id));
            }

            facts.Add(DecisionVehicleFacts.From(VehicleDtoMapper.ToDetail(vehicle)));
        }

        return Result.Success<IReadOnlyList<DecisionVehicleFacts>>(facts);
    }

    public static Error VehicleNotFound(string id) =>
        Error.NotFound("vehicle.not_found", $"Vehicle '{id}' was not found.");
}

public sealed record TcoEstimateQuery(string VehicleId, TcoAssumptions? Assumptions = null)
    : IQuery<Result<TcoResultDto>>;

public sealed class TcoEstimateHandler(IVehicleRepository repository)
    : IQueryHandler<TcoEstimateQuery, Result<TcoResultDto>>
{
    public async Task<Result<TcoResultDto>> HandleAsync(
        TcoEstimateQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = string.IsNullOrWhiteSpace(query.VehicleId)
            ? null
            : await repository.GetPublicByIdAsync(query.VehicleId.Trim(), cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<TcoResultDto>(DecisionVehicleLoader.VehicleNotFound(query.VehicleId ?? string.Empty));
        }

        var facts = DecisionVehicleFacts.From(VehicleDtoMapper.ToDetail(vehicle));
        return Result.Success(DecisionCalculator.ComputeTco(facts, query.Assumptions));
    }
}

public sealed record DecisionVehicleSummaryDto(
    string Id,
    string Label,
    decimal? Price,
    string Currency,
    double? PowerHp,
    double? Consumption,
    string FuelType,
    double? Seats,
    bool Verified);

public sealed record CompareSummaryDto(
    IReadOnlyList<DecisionVehicleSummaryDto> Vehicles,
    DecisionCalculator.HeadToHeadResultDto HeadToHead,
    DecisionCalculator.ScatterResultDto Scatter,
    DateTimeOffset AsOf,
    string Basis);

public sealed record CompareSummaryQuery(
    IReadOnlyList<string>? VehicleIds,
    DecisionCalculator.DecisionWeights? Weights = null)
    : IQuery<Result<CompareSummaryDto>>;

public sealed class CompareSummaryHandler(IVehicleRepository repository)
    : IQueryHandler<CompareSummaryQuery, Result<CompareSummaryDto>>
{
    public async Task<Result<CompareSummaryDto>> HandleAsync(
        CompareSummaryQuery query,
        CancellationToken cancellationToken = default)
    {
        var loaded = await DecisionVehicleLoader.LoadAsync(
            repository, query.VehicleIds, min: 2, max: 4, cancellationToken);
        if (loaded.IsFailure)
        {
            return Result.Failure<CompareSummaryDto>(loaded.Error);
        }

        var facts = loaded.Value;
        var headToHead = DecisionCalculator.ComputeHeadToHead(facts, query.Weights);
        var scatter = DecisionCalculator.BuildScatter(facts);
        var summaries = facts
            .Select(fact => new DecisionVehicleSummaryDto(
                fact.Id,
                fact.Label,
                fact.Price,
                fact.Currency,
                fact.PowerHp,
                fact.Consumption,
                fact.FuelType,
                fact.Seats,
                fact.Verified))
            .ToArray();
        return Result.Success(new CompareSummaryDto(
            summaries,
            headToHead,
            scatter,
            headToHead.AsOf,
            "catalog-reference-data-and-caller-weights"));
    }
}

public sealed record TrimFinderQuery(
    IReadOnlyList<string>? VehicleIds,
    DecisionCalculator.TrimConstraintsDto Constraints)
    : IQuery<Result<DecisionCalculator.TrimFinderResultDto>>;

public sealed class TrimFinderHandler(IVehicleRepository repository)
    : IQueryHandler<TrimFinderQuery, Result<DecisionCalculator.TrimFinderResultDto>>
{
    public async Task<Result<DecisionCalculator.TrimFinderResultDto>> HandleAsync(
        TrimFinderQuery query,
        CancellationToken cancellationToken = default)
    {
        var loaded = await DecisionVehicleLoader.LoadAsync(
            repository, query.VehicleIds, min: 1, max: 4, cancellationToken);
        if (loaded.IsFailure)
        {
            return Result.Failure<DecisionCalculator.TrimFinderResultDto>(loaded.Error);
        }

        return Result.Success(DecisionCalculator.EvaluateTrimConstraints(loaded.Value, query.Constraints));
    }
}

public sealed record ReverseBudgetQuery(DecisionCalculator.ReverseBudgetInputDto Input)
    : IQuery<Result<DecisionCalculator.ReverseBudgetResultDto>>;

public sealed class ReverseBudgetHandler
    : IQueryHandler<ReverseBudgetQuery, Result<DecisionCalculator.ReverseBudgetResultDto>>
{
    public Task<Result<DecisionCalculator.ReverseBudgetResultDto>> HandleAsync(
        ReverseBudgetQuery query,
        CancellationToken cancellationToken = default)
    {
        var input = query.Input;
        if (input.MonthlyPayment <= 0)
        {
            return Task.FromResult(Result.Failure<DecisionCalculator.ReverseBudgetResultDto>(Error.Validation(
                "decision.reverse_budget.monthly_payment",
                "Monthly payment must be greater than zero.")));
        }

        if (input.DownPayment < 0)
        {
            return Task.FromResult(Result.Failure<DecisionCalculator.ReverseBudgetResultDto>(Error.Validation(
                "decision.reverse_budget.down_payment",
                "Down payment must not be negative.")));
        }

        if (input.Months is < 1 or > 120)
        {
            return Task.FromResult(Result.Failure<DecisionCalculator.ReverseBudgetResultDto>(Error.Validation(
                "decision.reverse_budget.months",
                "Term must be between 1 and 120 months.")));
        }

        if (!double.IsFinite(input.AnnualRatePct) || input.AnnualRatePct is < 0 or > 60)
        {
            return Task.FromResult(Result.Failure<DecisionCalculator.ReverseBudgetResultDto>(Error.Validation(
                "decision.reverse_budget.rate",
                "Annual rate must be between 0 and 60 percent.")));
        }

        return Task.FromResult(Result.Success(DecisionCalculator.ComputeReverseBudget(input)));
    }
}

public sealed record EvidencePassportDto(
    string VehicleId,
    string Label,
    string VerificationStatus,
    bool Verified,
    string? SourceName,
    string? SourceUrl,
    JsonElement Provenance,
    int VerifiedMedia,
    int TotalMedia,
    DecisionCalculator.TrustExplanationDto Trust,
    IReadOnlyList<string> Missing,
    string Basis,
    DateTimeOffset AsOf);

public sealed record GetVehiclePassportQuery(string VehicleId) : IQuery<Result<EvidencePassportDto>>;

public sealed class GetVehiclePassportHandler(IVehicleRepository repository)
    : IQueryHandler<GetVehiclePassportQuery, Result<EvidencePassportDto>>
{
    public async Task<Result<EvidencePassportDto>> HandleAsync(
        GetVehiclePassportQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = string.IsNullOrWhiteSpace(query.VehicleId)
            ? null
            : await repository.GetPublicByIdAsync(query.VehicleId.Trim(), cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<EvidencePassportDto>(
                DecisionVehicleLoader.VehicleNotFound(query.VehicleId ?? string.Empty));
        }

        var detail = VehicleDtoMapper.ToDetail(vehicle);
        var facts = DecisionVehicleFacts.From(detail);
        var trust = DecisionCalculator.ExplainTrust(facts);
        var missing = new List<string>();
        if (!facts.Verified)
        {
            missing.Add("verification");
        }

        if (string.IsNullOrWhiteSpace(facts.SourceName) && string.IsNullOrWhiteSpace(facts.SourceUrl))
        {
            missing.Add("source");
        }

        if (facts.TotalMedia == 0)
        {
            missing.Add("media");
        }
        else if (facts.VerifiedMedia < facts.TotalMedia)
        {
            missing.Add("media_verification");
        }

        return Result.Success(new EvidencePassportDto(
            facts.Id,
            facts.Label,
            detail.Card.VerificationStatus,
            facts.Verified,
            facts.SourceName,
            facts.SourceUrl,
            detail.Provenance,
            facts.VerifiedMedia,
            facts.TotalMedia,
            trust,
            missing,
            "catalog-provenance-and-media",
            trust.AsOf));
    }
}

public sealed record GetTrustSignalsQuery(string VehicleId)
    : IQuery<Result<DecisionCalculator.TrustExplanationDto>>;

public sealed class GetTrustSignalsHandler(IVehicleRepository repository)
    : IQueryHandler<GetTrustSignalsQuery, Result<DecisionCalculator.TrustExplanationDto>>
{
    public async Task<Result<DecisionCalculator.TrustExplanationDto>> HandleAsync(
        GetTrustSignalsQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = string.IsNullOrWhiteSpace(query.VehicleId)
            ? null
            : await repository.GetPublicByIdAsync(query.VehicleId.Trim(), cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<DecisionCalculator.TrustExplanationDto>(
                DecisionVehicleLoader.VehicleNotFound(query.VehicleId ?? string.Empty));
        }

        var facts = DecisionVehicleFacts.From(VehicleDtoMapper.ToDetail(vehicle));
        return Result.Success(DecisionCalculator.ExplainTrust(facts));
    }
}
