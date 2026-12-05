using Velora.BuildingBlocks.Domain;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class MoneyTests
{
    [Fact]
    public void Add_WithSameCurrency_SumsAmounts()
    {
        var total = new Money(100m, CurrencyCode.AED).Add(new Money(50.25m, CurrencyCode.AED));

        Assert.Equal(150.25m, total.Amount);
        Assert.Equal("AED", total.Currency.Value);
    }

    [Fact]
    public void Add_WithDifferentCurrencies_Throws()
    {
        var usd = new Money(100m, CurrencyCode.USD);
        var aed = new Money(100m, CurrencyCode.AED);

        Assert.Throws<DomainException>(() => usd.Add(aed));
    }

    [Fact]
    public void Constructor_RejectsAmountWithTooManyDecimals()
    {
        Assert.Throws<DomainException>(() => new Money(10.001m, CurrencyCode.USD));
    }

    [Fact]
    public void Constructor_AllowsWholeAmountForZeroDecimalCurrency()
    {
        var money = new Money(1_500_000m, CurrencyCode.From("IRR"));

        Assert.Equal(1_500_000m, money.Amount);
        Assert.Equal(0, money.Currency.MinorUnits);
    }

    [Fact]
    public void Multiply_RoundsToCurrencyScale()
    {
        var money = new Money(19.99m, CurrencyCode.EUR).Multiply(1.15m);

        Assert.Equal(22.99m, money.Amount);
    }

    [Fact]
    public void From_UnknownCurrency_Throws()
    {
        Assert.Throws<DomainException>(() => CurrencyCode.From("XXX"));
    }
}
