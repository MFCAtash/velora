using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleFeatureTests
{
    private static readonly FakeClock Clock = new();
    private static readonly Guid TrimYearId = Guid.NewGuid();
    private static readonly Guid DefinitionId = Guid.NewGuid();

    [Fact]
    public void Definition_SlugifiesCanonicalName()
    {
        var result = VehicleFeatureDefinition.Create(" M Driver's Package ", null, Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal("m-driver-s-package", result.Value.Code);
        Assert.Equal("M Driver's Package", result.Value.Name);
        Assert.Equal("m-driver-s-package", VehicleFeatureDefinition.SlugFor("M Driver's Package"));
    }

    [Fact]
    public void Definition_RejectsEmptyName()
    {
        var result = VehicleFeatureDefinition.Create("   ", null, Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("feature_definition.name.empty", result.Error.Code);
    }

    [Theory]
    [InlineData("Heated seats", new[] { "comfort", "seats" })]
    [InlineData("Carbon-ceramic brakes", new[] { "brakes" })]
    [InlineData("360 camera (package)", new[] { "assistance" })]
    [InlineData("Apple CarPlay", new[] { "infotainment", "connectivity" })]
    [InlineData("M steering wheel", new[] { "chassis", "interior" })]
    [InlineData("Ambient lighting", new[] { "lighting" })]
    [InlineData("Some Unknown Gadget", new[] { "general" })]
    public void Classifier_TagsMultipleCategories(string featureName, string[] expected)
    {
        var categories = FeatureCategoryRules.CategoriesFor(featureName);

        Assert.Equal(expected.OrderBy(x => x, StringComparer.Ordinal).ToArray(),
            categories.OrderBy(x => x, StringComparer.Ordinal).ToArray());
    }

    [Fact]
    public void Classifier_SeedsUniqueCodesWithGeneralFallback()
    {
        var codes = FeatureCategoryRules.Categories.Select(category => category.Code).ToList();

        Assert.Equal(codes.Count, codes.Distinct(StringComparer.Ordinal).Count());
        Assert.Equal(FeatureCategoryRules.GeneralCode, codes[^1]);
        Assert.Equal(["general"], FeatureCategoryRules.CategoriesFor(null));
    }

    [Fact]
    public void TrimYearFeature_CreatesStandardAssignment()
    {
        var result = TrimYearFeature.Create(
            TrimYearId,
            DefinitionId,
            FeatureKind.Standard,
            "Official catalog",
            null,
            SpecificationVerificationStatus.Unverified,
            null,
            Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(FeatureKind.Standard, result.Value.Kind);
        Assert.Equal(TrimYearId, result.Value.TrimYearId);
    }

    [Fact]
    public void TrimYearFeature_Verified_RequiresSourceAndTimestamp()
    {
        var result = TrimYearFeature.Create(
            TrimYearId,
            DefinitionId,
            FeatureKind.Option,
            "Official catalog",
            null,
            SpecificationVerificationStatus.Verified,
            null,
            Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("trim_year_feature.verification.incomplete", result.Error.Code);
    }

    [Fact]
    public void TrimYearFeature_Unverified_MustNotCarryTimestamp()
    {
        var result = TrimYearFeature.Create(
            TrimYearId,
            DefinitionId,
            FeatureKind.Package,
            "Official catalog",
            null,
            SpecificationVerificationStatus.Unverified,
            Clock.UtcNow,
            Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("trim_year_feature.verification.timestamp_forbidden", result.Error.Code);
    }

    [Fact]
    public void TrimYearFeature_RequiresTrimYearAndDefinition()
    {
        var noTrimYear = TrimYearFeature.Create(
            Guid.Empty, DefinitionId, FeatureKind.Standard, null, null,
            SpecificationVerificationStatus.Unverified, null, Clock);
        var noDefinition = TrimYearFeature.Create(
            TrimYearId, Guid.Empty, FeatureKind.Standard, null, null,
            SpecificationVerificationStatus.Unverified, null, Clock);

        Assert.True(noTrimYear.IsFailure);
        Assert.True(noDefinition.IsFailure);
    }
}
