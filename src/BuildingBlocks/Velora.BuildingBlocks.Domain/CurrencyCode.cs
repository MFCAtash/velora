namespace Velora.BuildingBlocks.Domain;

public enum RoundingMode
{
    ToEven,
    AwayFromZero,
    Down,
    Up
}

/// <summary>
/// ISO-4217 currency with its minor unit and display symbol.
/// </summary>
public sealed record CurrencyCode
{
    private static readonly Dictionary<string, CurrencyCode> Known = new(StringComparer.OrdinalIgnoreCase)
    {
        ["AED"] = new("AED", 2, "د.إ"),
        ["USD"] = new("USD", 2, "$"),
        ["EUR"] = new("EUR", 2, "€"),
        ["GBP"] = new("GBP", 2, "£"),
        ["SAR"] = new("SAR", 2, "ر.س"),
        ["IRR"] = new("IRR", 0, "﷼"),
        ["JPY"] = new("JPY", 0, "¥")
    };

    private CurrencyCode(string value, int minorUnits, string symbol)
    {
        Value = value;
        MinorUnits = minorUnits;
        Symbol = symbol;
    }

    public string Value { get; }

    public int MinorUnits { get; }

    public string Symbol { get; }

    public static CurrencyCode AED => Known["AED"];

    public static CurrencyCode USD => Known["USD"];

    public static CurrencyCode EUR => Known["EUR"];

    public static CurrencyCode GBP => Known["GBP"];

    public static CurrencyCode From(string code)
    {
        if (string.IsNullOrWhiteSpace(code) || !Known.TryGetValue(code.Trim(), out var currency))
        {
            throw new DomainException($"currency.unknown:{code}");
        }

        return currency;
    }

    public override string ToString() => Value;
}
