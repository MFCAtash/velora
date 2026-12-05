namespace Velora.BuildingBlocks.Domain;

/// <summary>
/// Money value object. Amounts are stored in the currency's major unit with a fixed scale.
/// </summary>
public sealed record Money
{
    public Money(decimal amount, CurrencyCode currency, RoundingMode rounding = RoundingMode.ToEven)
    {
        ArgumentNullException.ThrowIfNull(currency);

        if (Round(amount, currency.MinorUnits, rounding) != amount)
        {
            throw new DomainException($"money.invalid_scale:{currency.Value}:{amount}");
        }

        Amount = amount;
        Currency = currency;
        Rounding = rounding;
    }

    public decimal Amount { get; }

    public CurrencyCode Currency { get; }

    public RoundingMode Rounding { get; }

    public bool IsNegative => Amount < 0;

    public static Money Zero(CurrencyCode currency) => new(0m, currency);

    public Money Add(Money other)
    {
        EnsureSameCurrency(other);
        return new Money(Amount + other.Amount, Currency, Rounding);
    }

    public Money Subtract(Money other)
    {
        EnsureSameCurrency(other);
        return new Money(Amount - other.Amount, Currency, Rounding);
    }

    public Money Multiply(decimal factor) =>
        new(Round(Amount * factor, Currency.MinorUnits, Rounding), Currency, Rounding);

    private void EnsureSameCurrency(Money other)
    {
        ArgumentNullException.ThrowIfNull(other);

        if (Currency != other.Currency)
        {
            throw new DomainException($"money.currency_mismatch:{Currency.Value}:{other.Currency.Value}");
        }
    }

    private static decimal Round(decimal value, int scale, RoundingMode mode) => mode switch
    {
        RoundingMode.ToEven => decimal.Round(value, scale, MidpointRounding.ToEven),
        RoundingMode.AwayFromZero => decimal.Round(value, scale, MidpointRounding.AwayFromZero),
        RoundingMode.Down => Math.Floor(value * (decimal)Math.Pow(10, scale)) / (decimal)Math.Pow(10, scale),
        RoundingMode.Up => Math.Ceiling(value * (decimal)Math.Pow(10, scale)) / (decimal)Math.Pow(10, scale),
        _ => decimal.Round(value, scale, MidpointRounding.ToEven)
    };

    public override string ToString() =>
        $"{Amount.ToString(System.Globalization.CultureInfo.InvariantCulture)} {Currency.Value}";
}
