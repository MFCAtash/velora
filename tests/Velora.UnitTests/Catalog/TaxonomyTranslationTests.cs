using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class TaxonomyTranslationTests
{
    private static readonly FakeClock Clock = new();

    [Theory]
    [InlineData("Mercedes-Benz", "mercedes-benz")]
    [InlineData("  BMW  M5  ", "bmw-m5")]
    [InlineData("911 GT3 RS", "911-gt3-rs")]
    [InlineData("بی‌ام‌و", "بی-ام-و")]
    [InlineData("يک", "یک")]
    [InlineData("مدل كد", "مدل-کد")]
    public void LocalizedSlug_NormalizesUnicode(string input, string expected)
    {
        var result = LocalizedSlug.Create(input);

        Assert.True(result.IsSuccess);
        Assert.Equal(expected, result.Value.Value);
        Assert.Equal(expected, LocalizedSlug.Normalize(input));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("!!!")]
    public void LocalizedSlug_RejectsEmptyAfterNormalization(string input)
    {
        var result = LocalizedSlug.Create(input);

        Assert.True(result.IsFailure);
    }

    [Fact]
    public void Model_UpsertTranslation_CreatesThenUpdatesOneRowPerLanguage()
    {
        var model = VehicleModel.Create(Guid.NewGuid(), "M5", "m5", Clock).Value;

        var first = model.UpsertTranslation("fa", "ام‌فایو", null, Clock);
        var second = model.UpsertTranslation("en", "M5", "m5", Clock);
        var update = model.UpsertTranslation("fa", "ام فایو", "m5-fa", Clock);

        Assert.True(first.IsSuccess);
        Assert.True(second.IsSuccess);
        Assert.True(update.IsSuccess);
        Assert.Equal(2, model.Translations.Count);

        var fa = model.Translations.Single(t => t.LanguageCode == "fa");
        Assert.Equal("ام فایو", fa.Name);
        Assert.Equal("m5-fa", fa.Slug);
    }

    [Fact]
    public void Model_UpsertTranslation_GeneratesSlugFromLocalizedName()
    {
        var model = VehicleModel.Create(Guid.NewGuid(), "M5", "m5", Clock).Value;

        var result = model.UpsertTranslation("FA", "بی‌ام‌و ام‌فایو", null, Clock);

        Assert.True(result.IsSuccess);
        var fa = Assert.Single(model.Translations);
        Assert.Equal("fa", fa.LanguageCode);
        Assert.Equal("بی-ام-و-ام-فایو", fa.Slug);
    }

    [Theory]
    [InlineData("", "نام", "language")]
    [InlineData("x", "نام", "language")]
    [InlineData("fa", "", "name.empty")]
    public void Trim_UpsertTranslation_RejectsInvalidInput(string language, string name, string codeSuffix)
    {
        var trim = VehicleTrim.Create(Guid.NewGuid(), "Competition", "competition", Clock).Value;

        var result = trim.UpsertTranslation(language, name, null, Clock);

        Assert.True(result.IsFailure);
        Assert.EndsWith(codeSuffix, result.Error.Code, StringComparison.Ordinal);
    }
}
