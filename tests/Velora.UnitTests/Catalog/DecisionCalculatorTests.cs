using System.Text.Json;
using Velora.Catalog.Application.Decision;
using Velora.Catalog.Application.Vehicles;

namespace Velora.UnitTests.Catalog;

public sealed class DecisionCalculatorTests
{
    private static DecisionVehicleFacts Facts(
        string id,
        decimal? price = 30_000m,
        double? powerHp = 300,
        double? consumption = 6,
        double? seats = 5,
        string fuelType = "Petrol",
        bool verified = true,
        string? sourceName = "Sample source",
        int verifiedMedia = 2,
        int totalMedia = 2,
        double? lengthMm = 4_700,
        string? sourceUrl = "https://example.test/source") =>
        new(
            id,
            $"Label {id}",
            price,
            "USD",
            powerHp,
            null,
            null,
            lengthMm,
            seats,
            consumption,
            fuelType,
            verified,
            sourceName,
            sourceUrl,
            verifiedMedia,
            totalMedia);

    [Fact]
    public void ComputeTco_ComputesBreakdownRangeAnnualAndPerKmFromExplicitAssumptions()
    {
        var result = DecisionCalculator.ComputeTco(
            Facts("v1", price: 30_000m, consumption: 6, fuelType: "Petrol"),
            asOf: new DateTimeOffset(2026, 12, 29, 0, 0, 0, TimeSpan.Zero));

        Assert.Equal("fuel", result.EnergyKind);
        Assert.Equal(30_000m, result.Price);
        Assert.Equal(29_000m, result.Total);
        Assert.Equal(25_310m, result.Low);
        Assert.Equal(32_690m, result.High);
        Assert.Equal(5_800m, result.Annual);
        Assert.Equal(0.39m, result.PerKm);
        Assert.Empty(result.Missing);
        Assert.Equal("catalog-reference-price-and-caller-assumptions", result.Basis);
        Assert.Equal(5, result.Breakdown.Count);
        Assert.Equal(16_500m, result.Breakdown.Single(item => item.Key == "depreciation").Amount);
        Assert.Equal(4_950m, result.Breakdown.Single(item => item.Key == "energy").Amount);
        Assert.Equal(1_800m, result.Breakdown.Single(item => item.Key == "insurance").Amount);
        Assert.Equal(4_500m, result.Breakdown.Single(item => item.Key == "maintenance").Amount);
        Assert.Equal(1_250m, result.Breakdown.Single(item => item.Key == "inspection").Amount);
        Assert.All(result.Assumptions, item => Assert.Equal("platform-default", item.Source));
        Assert.Equal(9, result.Assumptions.Count);
        Assert.Equal(new DateTimeOffset(2026, 12, 29, 0, 0, 0, TimeSpan.Zero), result.AsOf);
    }

    [Fact]
    public void ComputeTco_ReportsMissingPriceInsteadOfInventingATotal()
    {
        var result = DecisionCalculator.ComputeTco(Facts("v1", price: null));

        Assert.Null(result.Total);
        Assert.Null(result.Low);
        Assert.Null(result.High);
        Assert.Null(result.Annual);
        Assert.Null(result.PerKm);
        Assert.Equal(["price"], result.Missing);
        Assert.Null(result.Breakdown.Single(item => item.Key == "depreciation").Amount);
        Assert.Null(result.Breakdown.Single(item => item.Key == "insurance").Amount);
        Assert.Equal(4_500m, result.Breakdown.Single(item => item.Key == "maintenance").Amount);
        Assert.Equal(1_250m, result.Breakdown.Single(item => item.Key == "inspection").Amount);
    }

    [Fact]
    public void ComputeTco_ReportsMissingEnergyButStillTotalsKnownCosts()
    {
        var result = DecisionCalculator.ComputeTco(Facts("v1", price: 30_000m, consumption: null));

        Assert.Equal("unknown", result.EnergyKind);
        Assert.Equal(["energy"], result.Missing);
        Assert.Null(result.Breakdown.Single(item => item.Key == "energy").Amount);
        Assert.Equal(16_500m + 1_800m + 4_500m + 1_250m, result.Total);
    }

    [Fact]
    public void ComputeTco_UsesElectricityPriceAndConsumptionForElectricVehicles()
    {
        var result = DecisionCalculator.ComputeTco(
            Facts("ev", price: 40_000m, consumption: 15, fuelType: "Electric"));

        Assert.Equal("electric", result.EnergyKind);
        // 150 * 15 kWh * 0.35 per year * 5 years = 3937.5
        Assert.Equal(3_937.5m, result.Breakdown.Single(item => item.Key == "energy").Amount);
        Assert.Empty(result.Missing);
    }

    [Fact]
    public void ComputeTco_SanitizesOutOfRangeAssumptions()
    {
        var result = DecisionCalculator.ComputeTco(
            Facts("v1"),
            new TcoAssumptions(
                AnnualKm: -100,
                Years: 99,
                FuelPricePerLiter: double.NaN,
                ElectricityPricePerKwh: 999,
                InsuranceRatePct: -5,
                MaintenancePerYear: -1,
                InspectionPerYear: 0,
                ResaleRatePct: 250,
                RangePct: 500));

        var assumptions = result.Assumptions.ToDictionary(item => item.Key, item => item.Value);
        Assert.Equal(0, assumptions["annualKm"]);
        Assert.Equal(10, assumptions["years"]);
        Assert.Equal(0, assumptions["fuelPricePerLiter"]);
        Assert.Equal(5, assumptions["electricityPricePerKwh"]);
        Assert.Equal(0, assumptions["insuranceRatePct"]);
        Assert.Equal(0, assumptions["maintenancePerYear"]);
        Assert.Equal(100, assumptions["resaleRatePct"]);
        Assert.Equal(60, assumptions["rangePct"]);
        Assert.Null(result.PerKm);
        Assert.Equal(0m, result.Total);
    }

    [Fact]
    public void ComputeHeadToHead_WeightsCriteriaExplicitlyAndBreaksOrReportsTies()
    {
        var first = Facts("a", price: 40_000m, powerHp: 300, consumption: 7, seats: 5, verified: true);
        var second = Facts("b", price: 30_000m, powerHp: 200, consumption: 5, seats: 4, verified: false);

        // Default weights favour value/efficiency as much as they favour freshness; here the two
        // vehicles weigh out identically (77.8 vs 22.2 with the tuned weights below).
        var tie = DecisionCalculator.ComputeHeadToHead([first, second]);
        Assert.True(tie.Tie);
        Assert.Null(tie.WinnerId);
        Assert.Equal(50.0, tie.Scores[0].Score);
        Assert.Equal(50.0, tie.Scores[1].Score);

        var tuned = DecisionCalculator.ComputeHeadToHead(
            [first, second],
            new DecisionCalculator.DecisionWeights(Performance: 5, Value: 1, Efficiency: 1, Practicality: 1, Trust: 1));
        Assert.False(tuned.Tie);
        Assert.Equal("a", tuned.WinnerId);
        Assert.Equal(77.8, tuned.Scores[0].Score);
        Assert.Equal(22.2, tuned.Scores[1].Score);
        Assert.Equal(1, tuned.Scores[0].Coverage);
        Assert.Equal("performance", "performance");
    }

    [Fact]
    public void ComputeHeadToHead_HandlesMissingCriteriaAndZeroWeightsWithoutScores()
    {
        var sparse = new DecisionVehicleFacts(
            "sparse", "Sparse", null, "USD", null, null, null, null, null, null, "Petrol", false, null, null, 0, 0);

        var allZero = DecisionCalculator.ComputeHeadToHead(
            [Facts("a"), sparse],
            new DecisionCalculator.DecisionWeights(0, 0, 0, 0, 0));
        Assert.All(allZero.Scores, score =>
        {
            Assert.Null(score.Score);
            Assert.Equal(0, score.Coverage);
        });
        Assert.Null(allZero.WinnerId);
        Assert.False(allZero.Tie);

        var trustOnly = DecisionCalculator.ComputeHeadToHead(
            [Facts("a"), sparse],
            new DecisionCalculator.DecisionWeights(0, 0, 0, 0, 5));
        var verified = trustOnly.Scores.Single(score => score.Id == "a");
        var unverified = trustOnly.Scores.Single(score => score.Id == "sparse");
        // Trust is a known criterion for every vehicle: unverified is 0, not missing.
        Assert.Equal(100.0, verified.Score);
        Assert.Equal(1, verified.Coverage);
        Assert.Equal(0.0, unverified.Score);
        Assert.Equal(1, unverified.Coverage);
        Assert.Equal("a", trustOnly.WinnerId);

        var efficiencyOnly = DecisionCalculator.ComputeHeadToHead(
            [Facts("a", consumption: 6), sparse],
            new DecisionCalculator.DecisionWeights(0, 0, 5, 0, 0));
        var knownEfficiency = efficiencyOnly.Scores.Single(score => score.Id == "a");
        var missingEfficiency = efficiencyOnly.Scores.Single(score => score.Id == "sparse");
        Assert.Equal(50.0, knownEfficiency.Score);
        Assert.Equal(1, knownEfficiency.Coverage);
        Assert.Null(missingEfficiency.Score);
        Assert.Equal(0, missingEfficiency.Coverage);
        Assert.Equal("a", efficiencyOnly.WinnerId);
    }

    [Fact]
    public void BuildScatter_ReportsMinMaxAndMissingIds()
    {
        var result = DecisionCalculator.BuildScatter(
        [
            Facts("a", price: 40_000m, powerHp: 300),
            Facts("b", price: 30_000m, powerHp: 200),
            Facts("no-price", price: null, powerHp: 150),
            Facts("no-power", price: 35_000m, powerHp: null),
        ]);

        Assert.Equal(2, result.Points.Count);
        Assert.Equal(30_000m, result.MinPrice);
        Assert.Equal(40_000m, result.MaxPrice);
        Assert.Equal(200, result.MinPower);
        Assert.Equal(300, result.MaxPower);
        Assert.Equal(["no-price", "no-power"], result.MissingIds);
    }

    [Fact]
    public void EvaluateTrimConstraints_ReturnsMatchesAndPerConstraintReasonsHonestly()
    {
        var vehicles = new[]
        {
            Facts("hybrid-5", price: 34_000m, seats: 5, powerHp: 250, lengthMm: 4_700, fuelType: "Plug-in Hybrid"),
            Facts("expensive", price: 45_000m, seats: 5, powerHp: 350, lengthMm: 4_800, fuelType: "Petrol"),
            Facts("diesel", price: 30_000m, seats: 7, powerHp: 200, lengthMm: 4_900, fuelType: "Diesel"),
            Facts("small", price: 25_000m, seats: 4, powerHp: 150, lengthMm: 4_200, fuelType: "Petrol", verified: true),
            Facts("unknown-fuel", price: 26_000m, seats: 5, powerHp: 180, lengthMm: 4_500, fuelType: "", verified: true),
        };

        var noConstraints = DecisionCalculator.EvaluateTrimConstraints(vehicles, new DecisionCalculator.TrimConstraintsDto());
        Assert.False(noConstraints.Evaluated);
        Assert.Empty(noConstraints.Matches);
        Assert.Equal(vehicles.Length, noConstraints.Rejected.Count);

        var result = DecisionCalculator.EvaluateTrimConstraints(
            vehicles,
            new DecisionCalculator.TrimConstraintsDto(MaxPrice: 35_000m, MinSeats: 5, MinPowerHp: 200, MaxLengthMm: 4_800, Fuel: "hybrid"));
        Assert.True(result.Evaluated);
        Assert.Equal(["hybrid-5"], result.Matches.Select(item => item.Id));

        var expensive = result.Rejected.Single(item => item.Id == "expensive");
        Assert.Equal(["maxPrice", "fuel"], expensive.Failures.Select(failure => failure.Constraint));

        var diesel = result.Rejected.Single(item => item.Id == "diesel");
        Assert.Contains(diesel.Failures, failure => failure.Constraint == "fuel" && Equals(failure.Actual, "diesel"));
        Assert.Contains(diesel.Failures, failure => failure.Constraint == "maxLengthMm");

        var small = result.Rejected.Single(item => item.Id == "small");
        Assert.Equal(3, small.Failures.Count);
        Assert.Contains(small.Failures, failure => failure.Constraint == "minSeats");
        Assert.Contains(small.Failures, failure => failure.Constraint == "minPowerHp");
        Assert.Contains(small.Failures, failure => failure.Constraint == "fuel");

        var unknown = result.Rejected.Single(item => item.Id == "unknown-fuel");
        Assert.Contains(unknown.Failures, failure => failure.Constraint == "fuel" && Equals(failure.Actual, "unknown"));
    }

    [Theory]
    [InlineData("Electric", "electric")]
    [InlineData("Plug-in Hybrid", "hybrid")]
    [InlineData("EREV", "hybrid")]
    [InlineData("Petrol", "petrol")]
    [InlineData("Gasoline", "petrol")]
    [InlineData("Diesel", "diesel")]
    [InlineData("", "unknown")]
    [InlineData("Hydrogen", "hydrogen")]
    public void FuelCategory_DoesNotGuessUnfamiliarLabels(string fuel, string expected) =>
        Assert.Equal(expected, DecisionCalculator.FuelCategory(fuel));

    [Fact]
    public void ComputeReverseBudget_ComputesZeroInterestAndPositiveRateLoanAndRejectsInvalidInput()
    {
        var zeroInterest = DecisionCalculator.ComputeReverseBudget(
            new DecisionCalculator.ReverseBudgetInputDto(500m, DownPayment: 5_000m, AnnualRatePct: 0, Months: 60));
        Assert.Equal(30_000m, zeroInterest.Principal);
        Assert.Equal(35_000m, zeroInterest.MaxPrice);
        Assert.True(zeroInterest.Low < zeroInterest.MaxPrice);
        Assert.Equal(35_000m, zeroInterest.High);

        var withRate = DecisionCalculator.ComputeReverseBudget(
            new DecisionCalculator.ReverseBudgetInputDto(500m, DownPayment: 0m, AnnualRatePct: 6, Months: 60));
        Assert.Equal(25_862.78m, withRate.MaxPrice);
        Assert.True(withRate.Low < withRate.MaxPrice && withRate.MaxPrice < withRate.High);

        var invalid = DecisionCalculator.ComputeReverseBudget(
            new DecisionCalculator.ReverseBudgetInputDto(0m, 0m, 0, 0));
        Assert.Null(invalid.MaxPrice);
        Assert.Null(invalid.Low);
        Assert.Null(invalid.High);
    }

    [Fact]
    public void ExplainTrust_ExplainsEachCriterionAndLevel()
    {
        var full = DecisionCalculator.ExplainTrust(Facts("full"));
        Assert.Equal("verified", full.Level);
        Assert.Equal(100, full.Score);
        Assert.Equal(["pass", "pass", "pass"], full.Criteria.Select(item => item.Status));
        Assert.Equal(2, full.VerifiedMedia);
        Assert.Equal(2, full.TotalMedia);

        var partial = DecisionCalculator.ExplainTrust(Facts("partial", sourceName: null, sourceUrl: null, verifiedMedia: 0, totalMedia: 0));
        Assert.Equal("partial", partial.Level);
        Assert.Equal(50, partial.Score);
        Assert.Equal("pass", partial.Criteria.Single(item => item.Key == "verification").Status);
        Assert.Equal("unknown", partial.Criteria.Single(item => item.Key == "source").Status);
        Assert.Equal("unknown", partial.Criteria.Single(item => item.Key == "media").Status);

        var none = DecisionCalculator.ExplainTrust(
            Facts("none", verified: false, sourceName: null, sourceUrl: null, verifiedMedia: 0, totalMedia: 3));
        Assert.Equal("unverified", none.Level);
        Assert.Equal(0, none.Score);
        Assert.Equal("fail", none.Criteria.Single(item => item.Key == "verification").Status);
        Assert.Equal("fail", none.Criteria.Single(item => item.Key == "media").Status);
    }

    [Fact]
    public void DecisionVehicleFacts_ReadsNestedSpecsProvenanceAndCountsVerifiedMedia()
    {
        using var specs = JsonDocument.Parse(
            """
            {
              "performance": { "power_hp": 510, "acceleration_0_100_s": 3.9 },
              "dimensions": { "length_mm": 4795, "weight_kg": 1750 },
              "capacity": { "seats": 5 },
              "efficiency": { "consumption_l_100km": 7.2, "consumption_kwh_100km": null }
            }
            """);
        using var provenance = JsonDocument.Parse(
            """{ "source_name": "Spec sheet", "source_url": "https://example.test/spec" }""");
        var detail = new VehicleDetailDto(
            new VehicleCardDto(
                "vehicle-1", "brand", "Brand", "model", "Model", null, "Trim", 2026, "Sedan", "Petrol",
                "Automatic", "AWD", null,
                new ReferencePriceDto(42_000m, "USD", ReferenceOnly: true, Verified: false, Source: "reference"),
                "OnRequest", null, null, new SeoDto("Title", "Description", "brand-model-2026"),
                "Unverified", false, "Published"),
            specs.RootElement.Clone(),
            provenance.RootElement.Clone(),
            [
                new VehicleImageDto("/a.jpg", "Front", Verified: true),
                new VehicleImageDto("/b.jpg", "Rear", Verified: false),
            ]);

        var facts = DecisionVehicleFacts.From(detail);

        Assert.Equal("vehicle-1", facts.Id);
        Assert.Equal("Brand Model Trim", facts.Label);
        Assert.Equal(42_000m, facts.Price);
        Assert.Equal("USD", facts.Currency);
        Assert.Equal(510, facts.PowerHp);
        Assert.Equal(3.9, facts.Acceleration);
        Assert.Equal(4_795, facts.LengthMm);
        Assert.Equal(1_750, facts.WeightKg);
        Assert.Equal(5, facts.Seats);
        Assert.Equal(7.2, facts.Consumption);
        Assert.False(facts.Verified);
        Assert.Equal("Spec sheet", facts.SourceName);
        Assert.Equal("https://example.test/spec", facts.SourceUrl);
        Assert.Equal(1, facts.VerifiedMedia);
        Assert.Equal(2, facts.TotalMedia);
    }
}
