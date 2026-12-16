using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

/// <summary>Phase 4 Search + Engagement unit coverage. Honest matching on verified catalog fields only.</summary>
public sealed class Phase4SearchTests
{
    private static readonly FakeClock Clock = new();

    private static Vehicle BmwM5()
    {
        var snapshot = new VehicleSnapshot(
            VehicleId: "bmw-m5-g90-2026",
            BrandSlug: "bmw",
            BrandName: "BMW",
            ModelSlug: "m5",
            ModelName: "M5",
            Generation: "G90",
            GenerationYearFrom: 2026,
            TrimSlug: "m5",
            TrimName: "M5",
            ModelYear: 2026,
            BodyType: "Performance Luxury Sedan",
            FuelType: "Plug-in Hybrid",
            Transmission: "8-speed",
            Drivetrain: "AWD",
            EngineDescription: "4.4L V8",
            EngineDisplacementCc: 4395,
            PowerHp: 717,
            TorqueNm: 1000,
            Acceleration0To100S: 3.5m,
            TopSpeedKph: 250,
            AvailabilityStatus: "OnRequest",
            Location: null,
            SpecsJson: "{}",
            ProvenanceJson: "{}",
            VerificationStatus: "Unverified",
            Media: []);

        return Vehicle.Create(snapshot, Clock).Value;
    }

    [Fact]
    public void Normalize_PersianArabicEquivalence_Diacritics_And_Zwnj()
    {
        Assert.Equal("مرسدس بنز", SearchTextNormalizer.Normalize("مَرْسِدِس‌بنز"));      // diacritics + half-space
        Assert.Equal(SearchTextNormalizer.Normalize("كتاب"), SearchTextNormalizer.Normalize("کتاب"));
        Assert.Equal(SearchTextNormalizer.Normalize("ياسين"), SearchTextNormalizer.Normalize("یاسین"));
        Assert.Equal(SearchTextNormalizer.Normalize("كيف"), SearchTextNormalizer.Normalize("کیف"));
        Assert.Equal("بی ام و", SearchTextNormalizer.Normalize("بي‌ام‌و"));
        Assert.Equal(SearchTextNormalizer.Normalize("  bmw   m5  "), SearchTextNormalizer.Normalize("BMW M5".ToLowerInvariant()));

        // Persian and Arabic-Indic digits fold to ASCII (model/year queries: «m۵», «۲۰۲۶»).
        Assert.Equal("m5 2026", SearchTextNormalizer.Normalize("m۵ ۲۰۲۶"));
        Assert.Equal("m5 2026", SearchTextNormalizer.Normalize("m٥ ٢٠٢٦"));
    }

    [Fact]
    public void Score_Aliases_RequireBmwPersianVariants_ToMatch()
    {
        var vehicle = BmwM5();
        Assert.True(VehicleSearchScorer.Score(vehicle, "BMW") > 0);
        Assert.True(VehicleSearchScorer.Score(vehicle, "بی ام و") > 0);
        Assert.True(VehicleSearchScorer.Score(vehicle, "ب ام و") > 0);
        Assert.True(VehicleSearchScorer.Score(vehicle, "بی‌ام‌و") > 0);   // ZWNJ form
        Assert.True(VehicleSearchScorer.Score(vehicle, "بي‌ام‌و") > 0);   // Arabic Ya + ZWNJ
    }

    [Fact]
    public void Score_BmwM5Query_Matches_WithOrWithoutYear()
    {
        var vehicle = BmwM5();
        Assert.True(VehicleSearchScorer.Score(vehicle, "BMW M5") > 0);
        Assert.True(VehicleSearchScorer.Score(vehicle, "BMW M5 2026") > 0);
        Assert.True(VehicleSearchScorer.Score(vehicle, "بی ام و m5 2026") > 0);
    }

    [Fact]
    public void Score_OneLetterTypo_IsRecovered_ButMissingTokenIsNot()
    {
        var vehicle = BmwM5();
        Assert.True(VehicleSearchScorer.Score(vehicle, "BNW M5") > 0);   // BMW↔BNW one substitution
        Assert.True(VehicleSearchScorer.Score(vehicle, "BMW M4") == 0);  // M4 does not match M5 (not invented)
        Assert.True(VehicleSearchScorer.Score(vehicle, "BMW unknownmodel") == 0);
    }

    [Fact]
    public void Score_RequiresEveryQueryTokenToMatch()
    {
        var vehicle = BmwM5();
        Assert.Equal(0, VehicleSearchScorer.Score(vehicle, "BMW Mercedes"));
        Assert.Equal(0, VehicleSearchScorer.Score(vehicle, "   "));
    }

    [Fact]
    public void WithinOneEdit_Checks_Insertion_Deletion_Substitution_Transposition()
    {
        Assert.True(VehicleSearchScorer.WithinOneEdit("m5", "m5"));
        Assert.True(VehicleSearchScorer.WithinOneEdit("m5", "m4"));
        Assert.True(VehicleSearchScorer.WithinOneEdit("m5", "m55"));
        Assert.True(VehicleSearchScorer.WithinOneEdit("m55", "m5"));
        Assert.True(VehicleSearchScorer.WithinOneEdit("m5", "m5x"));    // insertion at end
        Assert.True(VehicleSearchScorer.WithinOneEdit("ab", "ba"));                        // transposition
        Assert.False(VehicleSearchScorer.WithinOneEdit("m5", "m4x"));
        Assert.False(VehicleSearchScorer.WithinOneEdit("m5", "m44"));
    }

    [Fact]
    public void Engagement_Validator_AllowListedTypes_NoPiiShape_VehicleId()
    {
        Assert.True(RecordEngagementValidator.TryValidate(new RecordEngagementCommand("Search", null, 5), out _));
        Assert.True(RecordEngagementValidator.TryValidate(new RecordEngagementCommand("View", "bmw-m5-g90-2026", null), out _));
        Assert.False(RecordEngagementValidator.TryValidate(new RecordEngagementCommand("Evil", null, null), out _));
        Assert.False(RecordEngagementValidator.TryValidate(new RecordEngagementCommand("View", "bad id;DROP", null), out _));
        Assert.False(RecordEngagementValidator.TryValidate(new RecordEngagementCommand("View", null, -1), out _));
        Assert.False(RecordEngagementValidator.TryValidate(new RecordEngagementCommand("View", null, 200_000), out _));
    }
}
