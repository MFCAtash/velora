using System.Globalization;
using System.Text.Json;
using Velora.Catalog.Application.Vehicles;

namespace Velora.Catalog.Application.Decision;

/// <summary>
/// Pure, deterministic decision calculators for F6A. They never invent data: missing catalogue
/// facts stay null and are reported, and every returned figure is reproducible from the
/// vehicle DTO plus explicit caller assumptions. No UI copy or locale formatting lives here.
/// </summary>
public sealed record TcoAssumptions(
    double AnnualKm = 15_000,
    int Years = 5,
    double FuelPricePerLiter = 1.1,
    double ElectricityPricePerKwh = 0.35,
    double InsuranceRatePct = 1.2,
    double MaintenancePerYear = 900,
    double InspectionPerYear = 250,
    double ResaleRatePct = 45,
    double RangePct = 20)
{
    public TcoAssumptions Sanitize() => new(
        Clamp(AnnualKm, 0, 200_000),
        (int)Math.Round(Clamp(Years, 1, 10)),
        Clamp(FuelPricePerLiter, 0, 20),
        Clamp(ElectricityPricePerKwh, 0, 5),
        Clamp(InsuranceRatePct, 0, 20),
        Clamp(MaintenancePerYear, 0, 50_000),
        Clamp(InspectionPerYear, 0, 10_000),
        Clamp(ResaleRatePct, 0, 100),
        Clamp(RangePct, 0, 60));

    private static double Clamp(double value, double min, double max) =>
        double.IsFinite(value) ? Math.Min(max, Math.Max(min, value)) : min;
}

public sealed record DecisionAssumptionDto(string Key, double Value, string Source);

public sealed record DecisionBreakdownDto(string Key, decimal? Amount);

public sealed record TcoResultDto(
    string VehicleId,
    string Currency,
    decimal? Price,
    decimal? Total,
    decimal? Low,
    decimal? High,
    decimal? Annual,
    decimal? PerKm,
    string EnergyKind,
    IReadOnlyList<DecisionBreakdownDto> Breakdown,
    IReadOnlyList<string> Missing,
    IReadOnlyList<DecisionAssumptionDto> Assumptions,
    string Basis,
    DateTimeOffset AsOf);

public sealed record DecisionVehicleFacts(
    string Id,
    string Label,
    decimal? Price,
    string Currency,
    double? PowerHp,
    double? Acceleration,
    double? WeightKg,
    double? LengthMm,
    double? Seats,
    double? Consumption,
    string FuelType,
    bool Verified,
    string? SourceName,
    string? SourceUrl,
    int VerifiedMedia,
    int TotalMedia)
{
    public static DecisionVehicleFacts From(VehicleDetailDto detail)
    {
        var card = detail.Card;
        var specs = detail.Specs;
        var electric = string.Equals(card.FuelType?.Trim(), "Electric", StringComparison.OrdinalIgnoreCase);
        var consumption = electric
            ? ReadNumber(specs, "efficiency", "consumption_kwh_100km")
            : ReadNumber(specs, "efficiency", "consumption_l_100km");
        var power = card.PowerHp is > 0
            ? card.PowerHp.Value
            : ReadNumber(specs, "performance", "power_hp");
        var parts = new[] { card.BrandName, card.ModelName, card.TrimName }
            .Where(part => !string.IsNullOrWhiteSpace(part))
            .Select(part => part!.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();
        var sourceName = ReadString(detail.Provenance, "source_name");
        var sourceUrl = ReadString(detail.Provenance, "source_url");
        return new DecisionVehicleFacts(
            card.Id,
            string.Join(' ', parts),
            card.Price?.Amount is > 0 ? card.Price.Amount : null,
            string.IsNullOrWhiteSpace(card.Price?.Currency) ? "USD" : card.Price.Currency,
            power is > 0 ? power : null,
            Positive(ReadNumber(specs, "performance", "acceleration_0_100_s")),
            Positive(ReadNumber(specs, "dimensions", "weight_kg")),
            Positive(ReadNumber(specs, "dimensions", "length_mm")),
            Positive(ReadNumber(specs, "capacity", "seats")),
            Positive(consumption),
            card.FuelType ?? string.Empty,
            string.Equals(card.VerificationStatus, "Verified", StringComparison.OrdinalIgnoreCase),
            sourceName,
            sourceUrl,
            detail.Media?.Count(item => item.Verified) ?? 0,
            detail.Media?.Count ?? 0);
    }

    internal static double? ReadNumber(JsonElement root, params string[] path)
    {
        var current = root;
        foreach (var segment in path)
        {
            if (current.ValueKind != JsonValueKind.Object || !current.TryGetProperty(segment, out current))
            {
                return null;
            }
        }

        if (current.ValueKind == JsonValueKind.Number && current.TryGetDouble(out var number))
        {
            return double.IsFinite(number) ? number : null;
        }

        if (current.ValueKind == JsonValueKind.String
            && double.TryParse(current.GetString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var parsed)
            && double.IsFinite(parsed))
        {
            return parsed;
        }

        return null;
    }

    internal static string? ReadString(JsonElement root, string property) =>
        root.ValueKind == JsonValueKind.Object
        && root.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static double? Positive(double? value) => value is > 0 ? value : null;
}

public static class DecisionCalculator
{
    public static TcoResultDto ComputeTco(
        DecisionVehicleFacts vehicle,
        TcoAssumptions? rawAssumptions = null,
        DateTimeOffset? asOf = null)
    {
        var assumptions = (rawAssumptions ?? new TcoAssumptions()).Sanitize();
        var price = vehicle.Price;
        var missing = new List<string>();
        if (price is null)
        {
            missing.Add("price");
        }

        var electric = string.Equals(vehicle.FuelType.Trim(), "Electric", StringComparison.OrdinalIgnoreCase);
        var consumption = vehicle.Consumption;
        var energyKind = consumption is null ? "unknown" : electric ? "electric" : "fuel";
        if (consumption is null)
        {
            missing.Add("energy");
        }

        var energyPrice = electric ? assumptions.ElectricityPricePerKwh : assumptions.FuelPricePerLiter;
        var energyPerYear = consumption is null
            ? (double?)null
            : (assumptions.AnnualKm / 100d) * consumption.Value * energyPrice;
        var energyTotal = energyPerYear is null ? (double?)null : energyPerYear.Value * assumptions.Years;
        var priceValue = price is null ? (double?)null : (double)price.Value;
        var depreciation = priceValue is null ? (double?)null : priceValue.Value * (1 - assumptions.ResaleRatePct / 100d);
        var insurance = priceValue is null
            ? (double?)null
            : priceValue.Value * (assumptions.InsuranceRatePct / 100d) * assumptions.Years;
        var maintenance = assumptions.MaintenancePerYear * assumptions.Years;
        var inspection = assumptions.InspectionPerYear * assumptions.Years;

        var canTotal = priceValue is not null;
        var total = canTotal
            ? new[] { depreciation, energyTotal, insurance }.Where(value => value is not null).Sum(value => value!.Value)
                + maintenance + inspection
            : (double?)null;

        var factor = assumptions.RangePct / 100d;
        var lowDepreciation = priceValue is null
            ? (double?)null
            : priceValue.Value * (1 - Math.Min(100, assumptions.ResaleRatePct * (1 + factor)) / 100d);
        var highDepreciation = priceValue is null
            ? (double?)null
            : priceValue.Value * (1 - Math.Max(0, assumptions.ResaleRatePct * (1 - factor)) / 100d);
        var lowEnergy = energyTotal is null ? (double?)null : energyTotal.Value * (1 - factor);
        var highEnergy = energyTotal is null ? (double?)null : energyTotal.Value * (1 + factor);
        var fixedCosts = maintenance + inspection;
        var low = canTotal ? fixedCosts + depreciationFix(lowDepreciation) + insurance!.Value + (lowEnergy ?? 0) : (double?)null;
        var high = canTotal ? fixedCosts + depreciationFix(highDepreciation) + insurance!.Value + (highEnergy ?? 0) : (double?)null;

        static double depreciationFix(double? value) => value ?? 0;

        var breakdown = new List<DecisionBreakdownDto>
        {
            new("depreciation", ToMoney(depreciation)),
            new("energy", ToMoney(energyTotal)),
            new("insurance", ToMoney(insurance)),
            new("maintenance", ToMoney(maintenance)),
            new("inspection", ToMoney(inspection)),
        };
        var assumptionList = new List<DecisionAssumptionDto>
        {
            new("annualKm", assumptions.AnnualKm, "platform-default"),
            new("years", assumptions.Years, "platform-default"),
            new("fuelPricePerLiter", assumptions.FuelPricePerLiter, "platform-default"),
            new("electricityPricePerKwh", assumptions.ElectricityPricePerKwh, "platform-default"),
            new("insuranceRatePct", assumptions.InsuranceRatePct, "platform-default"),
            new("maintenancePerYear", assumptions.MaintenancePerYear, "platform-default"),
            new("inspectionPerYear", assumptions.InspectionPerYear, "platform-default"),
            new("resaleRatePct", assumptions.ResaleRatePct, "platform-default"),
            new("rangePct", assumptions.RangePct, "platform-default"),
        };

        return new TcoResultDto(
            vehicle.Id,
            vehicle.Currency,
            price,
            ToMoney(total),
            ToMoney(low),
            ToMoney(high),
            total is null ? null : ToMoney(total.Value / assumptions.Years),
            total is null || assumptions.AnnualKm <= 0 || assumptions.Years <= 0
                ? null
                : ToMoney(total.Value / (assumptions.AnnualKm * assumptions.Years)),
            energyKind,
            breakdown,
            missing,
            assumptionList,
            "catalog-reference-price-and-caller-assumptions",
            asOf ?? DateTimeOffset.UtcNow);
    }

    public sealed record DecisionWeights(
        double Performance = 3,
        double Value = 4,
        double Efficiency = 3,
        double Practicality = 2,
        double Trust = 2)
    {
        public DecisionWeights Sanitize() => new(
            Clamp(Performance), Clamp(Value), Clamp(Efficiency), Clamp(Practicality), Clamp(Trust));

        private static double Clamp(double value) => double.IsFinite(value) ? Math.Min(5, Math.Max(0, value)) : 0;
    }

    public sealed record WeightedScoreDto(
        string Id,
        double? Score,
        double Coverage,
        IReadOnlyDictionary<string, double?> Criteria);

    public sealed record HeadToHeadResultDto(
        IReadOnlyList<WeightedScoreDto> Scores,
        string? WinnerId,
        bool Tie,
        DecisionWeights Weights,
        DateTimeOffset AsOf);

    private static readonly string[] Criteria = ["performance", "value", "efficiency", "practicality", "trust"];

    public static HeadToHeadResultDto ComputeHeadToHead(
        IReadOnlyList<DecisionVehicleFacts> vehicles,
        DecisionWeights? rawWeights = null,
        DateTimeOffset? asOf = null)
    {
        var weights = (rawWeights ?? new DecisionWeights()).Sanitize();
        var weightMap = new Dictionary<string, double>(StringComparer.Ordinal)
        {
            ["performance"] = weights.Performance,
            ["value"] = weights.Value,
            ["efficiency"] = weights.Efficiency,
            ["practicality"] = weights.Practicality,
            ["trust"] = weights.Trust,
        };
        var normalised = new Dictionary<string, double?[]>(StringComparer.Ordinal);
        foreach (var criterion in Criteria)
        {
            var values = vehicles.Select(vehicle => RawCriterion(vehicle, criterion)).ToArray();
            var present = values.Where(value => value is not null).Select(value => value!.Value).ToArray();
            var distinct = present.Distinct().Count();
            var scores = new double?[vehicles.Count];
            for (var index = 0; index < values.Length; index++)
            {
                var value = values[index];
                if (value is null)
                {
                    scores[index] = null;
                    continue;
                }

                if (distinct < 2)
                {
                    scores[index] = 50;
                    continue;
                }

                if (criterion == "trust")
                {
                    scores[index] = value.Value >= 1 ? 100 : 0;
                    continue;
                }

                var min = present.Min();
                var max = present.Max();
                var ratio = (value.Value - min) / (max - min);
                var lowerIsBetter = criterion is "value" or "efficiency";
                scores[index] = Math.Round((lowerIsBetter ? 1 - ratio : ratio) * 1000) / 10;
            }

            normalised[criterion] = scores;
        }

        var totalWeight = Criteria.Sum(criterion => weightMap[criterion]);
        var result = new List<WeightedScoreDto>(vehicles.Count);
        for (var index = 0; index < vehicles.Count; index++)
        {
            var criteria = new Dictionary<string, double?>(StringComparer.Ordinal);
            double weighted = 0;
            double availableWeight = 0;
            foreach (var criterion in Criteria)
            {
                var value = normalised[criterion][index];
                criteria[criterion] = value;
                if (value is not null && weightMap[criterion] > 0)
                {
                    weighted += value.Value * weightMap[criterion];
                    availableWeight += weightMap[criterion];
                }
            }

            var coverage = totalWeight > 0 ? availableWeight / totalWeight : 0;
            double? score = availableWeight > 0 && coverage >= 0.4
                ? Math.Round(weighted / availableWeight * 10) / 10
                : null;
            result.Add(new WeightedScoreDto(vehicles[index].Id, score, Math.Round(coverage * 1000) / 1000, criteria));
        }

        var ranked = result.Where(item => item.Score is not null).OrderByDescending(item => item.Score).ToArray();
        string? winnerId = null;
        var tie = false;
        if (ranked.Length > 0)
        {
            var top = ranked[0];
            if (ranked.Length > 1 && Math.Abs(top.Score!.Value - ranked[1].Score!.Value) < 0.05)
            {
                tie = true;
            }
            else
            {
                winnerId = top.Id;
            }
        }

        return new HeadToHeadResultDto(result, winnerId, tie, weights, asOf ?? DateTimeOffset.UtcNow);
    }

    private static double? RawCriterion(DecisionVehicleFacts vehicle, string criterion) => criterion switch
    {
        "performance" => vehicle.PowerHp,
        "value" => vehicle.Price is null ? null : (double)vehicle.Price.Value,
        "efficiency" => vehicle.Consumption,
        "practicality" => vehicle.Seats,
        "trust" => vehicle.Verified ? 1 : 0,
        _ => null,
    };

    public sealed record ScatterPointDto(string Id, string Label, decimal Price, double PowerHp);

    public sealed record ScatterResultDto(
        IReadOnlyList<ScatterPointDto> Points,
        decimal? MinPrice,
        decimal? MaxPrice,
        double? MinPower,
        double? MaxPower,
        IReadOnlyList<string> MissingIds);

    public static ScatterResultDto BuildScatter(IReadOnlyList<DecisionVehicleFacts> vehicles)
    {
        var points = new List<ScatterPointDto>();
        var missing = new List<string>();
        foreach (var vehicle in vehicles)
        {
            if (vehicle.Price is null || vehicle.PowerHp is null)
            {
                missing.Add(vehicle.Id);
                continue;
            }

            points.Add(new ScatterPointDto(vehicle.Id, vehicle.Label, vehicle.Price.Value, vehicle.PowerHp.Value));
        }

        return new ScatterResultDto(
            points,
            points.Count == 0 ? null : points.Min(point => point.Price),
            points.Count == 0 ? null : points.Max(point => point.Price),
            points.Count == 0 ? null : points.Min(point => point.PowerHp),
            points.Count == 0 ? null : points.Max(point => point.PowerHp),
            missing);
    }

    public sealed record TrimConstraintsDto(
        decimal? MaxPrice = null,
        int? MinSeats = null,
        double? MinPowerHp = null,
        int? MaxLengthMm = null,
        string Fuel = "any");

    public sealed record TrimFailureDto(string Constraint, object? Actual);

    public sealed record TrimEvaluationDto(string Id, string Label, bool Matches, IReadOnlyList<TrimFailureDto> Failures);

    public sealed record TrimFinderResultDto(
        IReadOnlyList<TrimEvaluationDto> Matches,
        IReadOnlyList<TrimEvaluationDto> Rejected,
        bool Evaluated,
        DateTimeOffset AsOf);

    public static TrimFinderResultDto EvaluateTrimConstraints(
        IReadOnlyList<DecisionVehicleFacts> vehicles,
        TrimConstraintsDto constraints,
        DateTimeOffset? asOf = null)
    {
        var fuel = (constraints.Fuel ?? "any").Trim().ToLowerInvariant();
        if (fuel is not ("any" or "electric" or "hybrid" or "petrol"))
        {
            fuel = "any";
        }

        var evaluated = constraints.MaxPrice is not null
            || constraints.MinSeats is not null
            || constraints.MinPowerHp is not null
            || constraints.MaxLengthMm is not null
            || fuel != "any";
        var results = new List<TrimEvaluationDto>();
        foreach (var vehicle in vehicles)
        {
            var failures = new List<TrimFailureDto>();
            if (constraints.MaxPrice is not null && (vehicle.Price is null || vehicle.Price > constraints.MaxPrice))
            {
                failures.Add(new TrimFailureDto("maxPrice", vehicle.Price));
            }

            if (constraints.MinSeats is not null && (vehicle.Seats is null || vehicle.Seats < constraints.MinSeats))
            {
                failures.Add(new TrimFailureDto("minSeats", vehicle.Seats));
            }

            if (constraints.MinPowerHp is not null && (vehicle.PowerHp is null || vehicle.PowerHp < constraints.MinPowerHp))
            {
                failures.Add(new TrimFailureDto("minPowerHp", vehicle.PowerHp));
            }

            if (constraints.MaxLengthMm is not null && (vehicle.LengthMm is null || vehicle.LengthMm > constraints.MaxLengthMm))
            {
                failures.Add(new TrimFailureDto("maxLengthMm", vehicle.LengthMm));
            }

            if (fuel != "any")
            {
                var actual = FuelCategory(vehicle.FuelType);
                if (actual != fuel)
                {
                    failures.Add(new TrimFailureDto("fuel", actual));
                }
            }

            results.Add(new TrimEvaluationDto(vehicle.Id, vehicle.Label, evaluated && failures.Count == 0, failures));
        }

        return new TrimFinderResultDto(
            results.Where(item => item.Matches).ToArray(),
            results.Where(item => !item.Matches).ToArray(),
            evaluated,
            asOf ?? DateTimeOffset.UtcNow);
    }

    /// <summary>
    /// Maps free-form fuel labels to the four constraint buckets without guessing: blank or
    /// unfamiliar labels stay in their own category so a fuel constraint fails honestly.
    /// </summary>
    public static string FuelCategory(string fuelType)
    {
        var lower = fuelType.Trim().ToLowerInvariant();
        if (lower.Length == 0)
        {
            return "unknown";
        }

        if (lower is "electric" or "bev")
        {
            return "electric";
        }

        if (lower.Contains("hybrid", StringComparison.Ordinal) || lower is "phev" or "erev")
        {
            return "hybrid";
        }

        return lower switch
        {
            "petrol" or "gasoline" or "benzine" => "petrol",
            "diesel" => "diesel",
            _ => lower,
        };
    }

    public sealed record ReverseBudgetInputDto(
        decimal MonthlyPayment,
        decimal DownPayment = 0,
        double AnnualRatePct = 0,
        int Months = 60);

    public sealed record ReverseBudgetResultDto(
        decimal? MaxPrice,
        decimal? Principal,
        decimal? Low,
        decimal? High,
        ReverseBudgetInputDto Assumptions,
        DateTimeOffset AsOf);

    public static ReverseBudgetResultDto ComputeReverseBudget(
        ReverseBudgetInputDto input,
        DateTimeOffset? asOf = null)
    {
        var downPayment = input.DownPayment < 0 ? 0 : input.DownPayment;
        var months = input.Months;
        var rate = Math.Max(0, double.IsFinite(input.AnnualRatePct) ? input.AnnualRatePct : 0);
        var valid = input.MonthlyPayment > 0 && months is >= 1 and <= 120 && rate <= 60;
        var assumptions = new ReverseBudgetInputDto(input.MonthlyPayment, downPayment, rate, months);
        if (!valid)
        {
            return new ReverseBudgetResultDto(null, null, null, null, assumptions, asOf ?? DateTimeOffset.UtcNow);
        }

        var principal = Principal(input.MonthlyPayment, rate, months);
        var low = Principal(input.MonthlyPayment, Math.Min(60, rate + 2), months) + downPayment;
        var high = Principal(input.MonthlyPayment, Math.Max(0, rate - 2), months) + downPayment;
        return new ReverseBudgetResultDto(
            ToMoney((double)(principal + downPayment)),
            ToMoney((double)principal),
            ToMoney((double)low),
            ToMoney((double)high),
            assumptions,
            asOf ?? DateTimeOffset.UtcNow);
    }

    private static decimal Principal(decimal monthlyPayment, double annualRatePct, int months)
    {
        var monthlyRate = annualRatePct / 100d / 12d;
        if (monthlyRate <= 0)
        {
            return monthlyPayment * months;
        }

        var factor = 1 - Math.Pow(1 + monthlyRate, -months);
        return (decimal)((double)monthlyPayment * factor / monthlyRate);
    }

    public sealed record TrustCriterionDto(string Key, string Status, int Weight);

    public sealed record TrustExplanationDto(
        string Level,
        int Score,
        IReadOnlyList<TrustCriterionDto> Criteria,
        int VerifiedMedia,
        int TotalMedia,
        string? SourceName,
        string? SourceUrl,
        DateTimeOffset AsOf);

    public static TrustExplanationDto ExplainTrust(DecisionVehicleFacts vehicle, DateTimeOffset? asOf = null)
    {
        var source = !string.IsNullOrWhiteSpace(vehicle.SourceName) || !string.IsNullOrWhiteSpace(vehicle.SourceUrl);
        var ratio = vehicle.TotalMedia > 0
            ? Math.Min(1d, Math.Max(0d, (double)vehicle.VerifiedMedia / vehicle.TotalMedia))
            : (double?)null;
        var criteria = new List<TrustCriterionDto>
        {
            new("verification", vehicle.Verified ? "pass" : "fail", 50),
            new("source", source ? "pass" : "unknown", 25),
            new(
                "media",
                ratio is null ? "unknown" : ratio == 1 ? "pass" : ratio == 0 ? "fail" : "unknown",
                25),
        };
        var score = (vehicle.Verified ? 50 : 0)
            + (source ? 25 : 0)
            + (ratio is null ? 0 : (int)Math.Round(ratio.Value * 25));
        var level = vehicle.Verified && score >= 75 ? "verified" : score >= 40 ? "partial" : "unverified";
        return new TrustExplanationDto(
            level,
            score,
            criteria,
            vehicle.VerifiedMedia,
            vehicle.TotalMedia,
            vehicle.SourceName,
            vehicle.SourceUrl,
            asOf ?? DateTimeOffset.UtcNow);
    }

    private static decimal? ToMoney(double? value) =>
        value is null ? null : Math.Round((decimal)value.Value, 2, MidpointRounding.AwayFromZero);
}
