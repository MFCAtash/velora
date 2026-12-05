using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Brands.Events;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class BrandTests
{
    private readonly FakeClock _clock = new();

    [Fact]
    public void Create_WithValidData_ReturnsDraftBrand()
    {
        var result = Brand.Create("BMW", "bmw", null, _clock);

        Assert.True(result.IsSuccess);
        var brand = result.Value;
        Assert.Equal("BMW", brand.Name);
        Assert.Equal("bmw", brand.Slug.Value);
        Assert.Equal(BrandStatus.Draft, brand.Status);
        Assert.False(brand.IsDeleted);
        Assert.Single(brand.DomainEvents);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_WithEmptyName_Fails(string? name)
    {
        var result = Brand.Create(name, "bmw", null, _clock);

        Assert.True(result.IsFailure);
        Assert.Equal("brand.name.empty", result.Error.Code);
    }

    [Fact]
    public void Create_WithTooShortName_Fails()
    {
        var result = Brand.Create("A", "bmw", null, _clock);

        Assert.True(result.IsFailure);
        Assert.Equal("brand.name.length", result.Error.Code);
    }

    [Fact]
    public void Create_WithInvalidSlug_Fails()
    {
        var result = Brand.Create("BMW", "not a slug!", null, _clock);

        Assert.True(result.IsFailure);
        Assert.StartsWith("brand.slug.", result.Error.Code, StringComparison.Ordinal);
    }

    [Fact]
    public void Publish_ChangesStatusAndRaisesEvent()
    {
        var brand = Brand.Create("BMW", "bmw", null, _clock).Value;
        brand.ClearDomainEvents();
        _clock.Advance(TimeSpan.FromMinutes(5));

        var result = brand.Publish(_clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(BrandStatus.Published, brand.Status);
        Assert.Contains(brand.DomainEvents, e => e is BrandPublished);
    }

    [Fact]
    public void Publish_WhenAlreadyPublished_IsIdempotent()
    {
        var brand = Brand.Create("BMW", "bmw", null, _clock).Value;
        brand.Publish(_clock);
        brand.ClearDomainEvents();

        var result = brand.Publish(_clock);

        Assert.True(result.IsSuccess);
        Assert.Empty(brand.DomainEvents);
    }

    [Fact]
    public void Rename_UpdatesNameAndTimestamp()
    {
        var brand = Brand.Create("BMW", "bmw", null, _clock).Value;
        _clock.Advance(TimeSpan.FromHours(1));

        var result = brand.Rename("BMW Group", _clock);

        Assert.True(result.IsSuccess);
        Assert.Equal("BMW Group", brand.Name);
        Assert.Equal(_clock.UtcNow, brand.UpdatedAt);
    }

    [Fact]
    public void AddTranslation_ForSameLanguage_UpdatesInPlace()
    {
        var brand = Brand.Create("BMW", "bmw", null, _clock).Value;

        brand.AddTranslation("fa", "بی‌ام‌و", null, _clock);
        brand.AddTranslation("fa", "بی ام و", null, _clock);

        var translation = Assert.Single(brand.Translations);
        Assert.Equal("بی ام و", translation.Name);
    }

    [Fact]
    public void SoftDelete_MarksDeletedAndKeepsRecord()
    {
        var brand = Brand.Create("BMW", "bmw", null, _clock).Value;

        var result = brand.SoftDelete(_clock);

        Assert.True(result.IsSuccess);
        Assert.True(brand.IsDeleted);
    }
}
