using Velora.Catalog.Domain.Brands;

namespace Velora.UnitTests.Catalog;

public sealed class BrandSlugTests
{
    [Theory]
    [InlineData("BMW", "bmw")]
    [InlineData("Mercedes-Benz", "mercedes-benz")]
    [InlineData("  Audi  ", "audi")]
    [InlineData("Alfa_Romeo", "alfa-romeo")]
    [InlineData("Land   Rover", "land-rover")]
    public void Create_NormalizesInput(string input, string expected)
    {
        var result = BrandSlug.Create(input);

        Assert.True(result.IsSuccess);
        Assert.Equal(expected, result.Value.Value);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("bmw!")]
    [InlineData("بي ام و")]
    public void Create_RejectsInvalidInput(string input)
    {
        var result = BrandSlug.Create(input);

        Assert.True(result.IsFailure);
    }

    [Fact]
    public void Create_RejectsSlugLongerThanLimit()
    {
        var input = new string('a', BrandSlug.MaxLength + 1);

        var result = BrandSlug.Create(input);

        Assert.True(result.IsFailure);
        Assert.Equal("brand.slug.too_long", result.Error.Code);
    }

    [Fact]
    public void Equality_IsValueBased()
    {
        var left = BrandSlug.Create("bmw").Value;
        var right = BrandSlug.Create("BMW").Value;

        Assert.Equal(left, right);
        Assert.True(left == right);
    }
}
