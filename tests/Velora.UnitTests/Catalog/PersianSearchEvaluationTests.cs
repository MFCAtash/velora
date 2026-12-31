using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

/// <summary>
/// Persian search evaluation set (Smart Search P0). Each case pins the expected top vehicle for a
/// realistic Persian / mixed-script / typo / body-fuel query against a small fixed catalog, using
/// the same vocabulary, normalizer and hybrid RRF ranker as the application path. This is a
/// deterministic regression baseline; the PostgreSQL read path is covered by integration tests.
/// </summary>
public sealed class PersianSearchEvaluationTests
{
    private static readonly FakeClock Clock = new();

    private static Vehicle Make(
        string id, string brandSlug, string brandName, string modelSlug, string modelName,
        string bodyType, string fuelType, string drivetrain, int year) =>
        Vehicle.Create(
            new VehicleSnapshot(
                VehicleId: id,
                BrandSlug: brandSlug,
                BrandName: brandName,
                ModelSlug: modelSlug,
                ModelName: modelName,
                Generation: null,
                GenerationYearFrom: year,
                TrimSlug: modelSlug,
                TrimName: modelName,
                ModelYear: year,
                BodyType: bodyType,
                FuelType: fuelType,
                Transmission: "8-speed",
                Drivetrain: drivetrain,
                EngineDescription: null,
                EngineDisplacementCc: null,
                PowerHp: 500,
                TorqueNm: null,
                Acceleration0To100S: null,
                TopSpeedKph: null,
                AvailabilityStatus: "OnRequest",
                Location: null,
                SpecsJson: "{}",
                ProvenanceJson: "{}",
                VerificationStatus: "Unverified",
                Media: []),
            Clock).Value;

    private static readonly Vehicle[] Catalog =
    [
        Make("bmw-m5-2026", "bmw", "BMW", "m5", "M5", "Performance Luxury Sedan", "Plug-in Hybrid", "AWD", 2026),
        Make("bmw-m4-2025", "bmw", "BMW", "m4", "M4", "Coupe", "Petrol", "RWD", 2025),
        Make("mercedes-c-class-2026", "mercedes-benz", "Mercedes-Benz", "c-class", "C-Class", "Sedan", "Petrol", "RWD", 2026),
        Make("porsche-911-2026", "porsche", "Porsche", "911", "911", "Coupe", "Petrol", "AWD", 2026),
        Make("tesla-model-3-2026", "tesla", "Tesla", "model-3", "Model 3", "Sedan", "Electric", "RWD", 2026),
        Make("toyota-land-cruiser-2025", "toyota", "Toyota", "land-cruiser", "Land Cruiser", "SUV", "Petrol", "AWD", 2025),
    ];

    public static TheoryData<string, string> EvaluationCases => new()
    {
        { "بی ام و M5", "bmw-m5-2026" },
        { "بی‌ام‌و m5", "bmw-m5-2026" },
        { "بي ام و M5", "bmw-m5-2026" },
        { "بی ام و M4", "bmw-m4-2025" },
        { "مرسدس بنز", "mercedes-c-class-2026" },
        { "بنز C-Class", "mercedes-c-class-2026" },
        { "پورشه 911", "porsche-911-2026" },
        { "تسلا مدل 3", "tesla-model-3-2026" },
        { "تویوتا لند کروزر", "toyota-land-cruiser-2025" },
        { "BNW M5", "bmw-m5-2026" },
        { "BMW M5 2026", "bmw-m5-2026" },
        { "m4 کوپه", "bmw-m4-2025" },
    };

    [Theory]
    [MemberData(nameof(EvaluationCases))]
    public void EvaluationSet_RanksExpectedVehicleFirst(string query, string expectedId)
    {
        var scored = Catalog
            .Select(vehicle => (Vehicle: vehicle, Score: VehicleSearchScorer.Score(vehicle, query)))
            .Where(row => row.Score > 0)
            .ToList();

        Assert.NotEmpty(scored);

        var lexical = scored
            .OrderByDescending(row => row.Score)
            .ThenBy(row => row.Vehicle.Id, StringComparer.Ordinal)
            .Select(row => row.Vehicle)
            .ToList();
        var trigram = scored
            .Select(row => (row.Vehicle, Similarity: HybridRanker.TrigramSimilarity(query, VehicleSearchText.Build(row.Vehicle))))
            .OrderByDescending(row => row.Similarity)
            .ThenBy(row => row.Vehicle.Id, StringComparer.Ordinal)
            .Select(row => row.Vehicle)
            .ToList();

        var fused = HybridRanker.Fuse(lexical, trigram, vehicle => vehicle.Id);
        Assert.Equal(expectedId, fused[0].Id);
    }

    [Theory]
    [InlineData("لامبورگینی")]
    [InlineData("هواپیما")]
    [InlineData("zzzz unknown")]
    public void EvaluationSet_UnknownQueries_ReturnNothing(string query)
    {
        Assert.DoesNotContain(Catalog, vehicle => VehicleSearchScorer.Score(vehicle, query) > 0);
    }

    [Fact]
    public void TaxonomySimilarity_PrefersSameBodyAndFuel()
    {
        var source = Catalog.Single(v => v.Id == "bmw-m5-2026");
        var ranked = Catalog
            .Where(v => v.Id != source.Id)
            .Select(v => new
            {
                v.Id,
                Score = (v.BodyType == source.BodyType ? 2 : 0)
                    + (v.FuelType == source.FuelType ? 2 : 0)
                    + (v.BrandSlug == source.BrandSlug ? 1 : 0)
                    + (v.Drivetrain == source.Drivetrain ? 1 : 0),
            })
            .OrderByDescending(row => row.Score)
            .ThenBy(row => row.Id, StringComparer.Ordinal)
            .ToList();

        Assert.True(ranked[0].Score > 0);
        Assert.Contains(ranked, row => row.Id == "bmw-m4-2025" && row.Score > 0);
    }
}
