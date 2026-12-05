using Velora.BuildingBlocks.Domain;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class ValueObjectsTests
{
    [Fact]
    public void CountryCode_normalizes_and_validates()
    {
        Assert.Equal("AE", CountryCode.From("ae").Value);
        Assert.Equal("DE", CountryCode.From(" DE ").Value);
        Assert.Throws<DomainException>(() => CountryCode.From("USA"));
        Assert.Throws<DomainException>(() => CountryCode.From("1A"));
    }

    [Fact]
    public void CurrencyCode_has_valid_symbol_not_replacement_char()
    {
        Assert.Equal("$", CurrencyCode.USD.Symbol);
        Assert.Equal("€", CurrencyCode.EUR.Symbol);
        Assert.Equal("£", CurrencyCode.GBP.Symbol);
        Assert.Equal("¥", CurrencyCode.From("JPY").Symbol);
        Assert.Equal("AED", CurrencyCode.AED.Value);
        Assert.Equal(2, CurrencyCode.USD.MinorUnits);
        Assert.DoesNotContain('�', CurrencyCode.AED.Symbol);
        Assert.Throws<DomainException>(() => CurrencyCode.From("XXX"));
    }

    [Fact]
    public void Vin_validates_iso3779()
    {
        var vin = Vin.Create("WBA3A5C55CF256789");
        Assert.Equal("WBA3A5C55CF256789", vin.Value);
        Assert.Equal("6789", vin.Last4);
        Assert.Equal(vin, Vin.Create(" wba3a5c55cf256789 "));
        Assert.Throws<DomainException>(() => Vin.Create("SHORT"));
        Assert.Throws<DomainException>(() => Vin.Create("WBA3A5C55CF25678I")); // forbidden I
        Assert.Throws<DomainException>(() => Vin.Create("WBA3A5C55CF25678O")); // forbidden O
        Assert.Throws<DomainException>(() => Vin.Create("WBA3A5C55CF25678Q")); // forbidden Q
    }

    [Fact]
    public void Email_normalizes_and_validates()
    {
        Assert.Equal("a@b.com", Email.Create(" A@B.com ").Value);
        Assert.Throws<DomainException>(() => Email.Create("nope"));
        Assert.Throws<DomainException>(() => Email.Create("a@b@c.com"));
    }

    [Fact]
    public void Slug_validates_format()
    {
        Assert.Equal("bmw-m5", Slug.Create("BMW-M5").Value);
        Assert.Throws<DomainException>(() => Slug.Create("-bmw"));
        Assert.Throws<DomainException>(() => Slug.Create("bmw--m5"));
        Assert.Throws<DomainException>(() => Slug.Create("bmw m5"));
    }

    [Fact]
    public void LocalizedText_falls_back()
    {
        var t = LocalizedText.Create(new[]
        {
            new KeyValuePair<string, string>("fa", "بی‌ام‌و"),
            new KeyValuePair<string, string>("en", "BMW")
        });
        Assert.Equal("BMW", t.For("en"));
        Assert.Equal("BMW", t.For("fr", "en"));
        Assert.Equal("بی‌ام‌و", t.For("fa"));
    }

    [Fact]
    public void Percentage_and_DateRange_and_UnitValue_validate()
    {
        Assert.Equal(7.5m, Percentage.FromPercent(7.5m).Percent);
        Assert.Throws<DomainException>(() => Percentage.FromFraction(1.5m));
        Assert.True(DateRange.Create(new DateOnly(2026, 1, 1), new DateOnly(2026, 12, 31)).Contains(new DateOnly(2026, 6, 1)));
        Assert.Throws<DomainException>(() => DateRange.Create(new DateOnly(2026, 12, 31), new DateOnly(2026, 1, 1)));
        var uv = UnitValue.Create(4.4m, "L");
        Assert.Equal(4.4m, uv.Value);
        Assert.Equal("L", uv.Unit);
    }

    [Fact]
    public void PhoneNumber_normalizes()
    {
        Assert.Equal("+971501234567", PhoneNumber.Create("+971 50 123 4567").Value);
        Assert.Throws<DomainException>(() => PhoneNumber.Create("12"));
    }

    // keep FakeClock referenced
    [Fact] public void FakeClock_smoke() => Assert.NotNull(new FakeClock());
}
