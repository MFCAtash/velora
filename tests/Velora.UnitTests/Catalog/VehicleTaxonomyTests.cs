using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleTaxonomyTests
{
    private static readonly FakeClock Clock = new();
    private static readonly Guid BrandId = Guid.NewGuid();
    private static readonly Guid ModelId = Guid.NewGuid();
    private static readonly Guid GenerationId = Guid.NewGuid();
    private static readonly Guid TrimId = Guid.NewGuid();

    [Theory]
    [InlineData("G90", "g90")]
    [InlineData("F82 G82", "f82-g82")]
    [InlineData("IONIQ 5 N", "ioniq-5-n")]
    [InlineData("  Mercedes-Benz__AMG  ", "mercedes-benz-amg")]
    [InlineData("GT3 RS", "gt3-rs")]
    public void TaxonomySlug_NormalizesLikeSqlBackfill(string input, string expected)
    {
        var result = TaxonomySlug.Create(input);

        Assert.True(result.IsSuccess);
        Assert.Equal(expected, result.Value.Value);
        Assert.Equal(expected, TaxonomySlug.Normalize(input));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("!!!")]
    [InlineData("بي ام و")]
    public void TaxonomySlug_RejectsEmptyAfterNormalization(string input)
    {
        var result = TaxonomySlug.Create(input);

        Assert.True(result.IsFailure);
    }

    [Fact]
    public void TaxonomySlug_RejectsSlugLongerThanLimit()
    {
        var result = TaxonomySlug.Create(new string('a', TaxonomySlug.MaxLength + 1));

        Assert.True(result.IsFailure);
        Assert.Equal("taxonomy.slug.too_long", result.Error.Code);
    }

    [Fact]
    public void Model_RequiresBrand()
    {
        var result = VehicleModel.Create(Guid.Empty, "M5", "m5", Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_model.brand.required", result.Error.Code);
    }

    [Fact]
    public void Model_CreatesWithNormalizedSlug()
    {
        var result = VehicleModel.Create(BrandId, " M5 ", "M5", Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(BrandId, result.Value.BrandId);
        Assert.Equal("M5", result.Value.Name);
        Assert.Equal("m5", result.Value.Slug.Value);
        Assert.NotEqual(Guid.Empty, result.Value.Id);
    }

    [Fact]
    public void Generation_RejectsReversedYearRange()
    {
        var result = VehicleGeneration.Create(ModelId, "G90", "g90", 2030, 2026, Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_generation.year.range", result.Error.Code);
    }

    [Fact]
    public void Generation_RejectsOutOfRangeYear()
    {
        var result = VehicleGeneration.Create(ModelId, "G90", "g90", 1899, null, Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_generation.year.invalid", result.Error.Code);
    }

    [Fact]
    public void Generation_CreatesWithYearFrom()
    {
        var result = VehicleGeneration.Create(ModelId, "F82 G82", "F82 G82", 2026, null, Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal("f82-g82", result.Value.Slug.Value);
        Assert.Equal(2026, result.Value.YearFrom);
        Assert.Null(result.Value.YearTo);
    }

    [Fact]
    public void Trim_RequiresGeneration()
    {
        var result = VehicleTrim.Create(Guid.Empty, "Competition", "competition", Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_trim.generation.required", result.Error.Code);
    }

    [Fact]
    public void TrimYear_RejectsInvalidYear()
    {
        var result = VehicleTrimYear.Create(TrimId, 1800, Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_trim_year.year.invalid", result.Error.Code);
    }

    [Fact]
    public void TrimYear_CreatesForValidYear()
    {
        var result = VehicleTrimYear.Create(TrimId, 2026, Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(TrimId, result.Value.TrimId);
        Assert.Equal(2026, result.Value.Year);
    }
}
