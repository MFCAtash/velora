namespace Velora.BuildingBlocks.Domain;

/// <summary>ISO-3166-1 alpha-2 country code (e.g. AE, DE, US).</summary>
public sealed record CountryCode
{
    private CountryCode(string value) => Value = value;

    public string Value { get; private set; }

    public static CountryCode From(string code)
    {
        Guard.NotNullOrWhiteSpace(code, nameof(code));
        var normalized = code.Trim().ToUpperInvariant();
        if (normalized.Length != 2 || !normalized.All(char.IsAsciiLetter))
        {
            throw new DomainException($"country.invalid:{code}");
        }

        return new CountryCode(normalized);
    }

    public override string ToString() => Value;
}

/// <summary>A text value carried per language code (e.g. fa, en, ar).</summary>
public sealed record LocalizedText
{
    private LocalizedText(IReadOnlyDictionary<string, string> values) => Values = values;

    public IReadOnlyDictionary<string, string> Values { get; }

    public static LocalizedText Create(IEnumerable<KeyValuePair<string, string>> translations)
    {
        ArgumentNullException.ThrowIfNull(translations);
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var (language, text) in translations)
        {
            if (string.IsNullOrWhiteSpace(language))
            {
                throw new DomainException("localized.language.required");
            }

            map[language.Trim().ToLowerInvariant()] = text ?? string.Empty;
        }

        return new LocalizedText(map);
    }

    public string? For(string languageCode)
        => Values.TryGetValue(languageCode.Trim().ToLowerInvariant(), out var value) ? value : null;

    public string For(string languageCode, string fallbackLanguageCode = "en")
        => For(languageCode) ?? For(fallbackLanguageCode) ?? Values.Values.FirstOrDefault() ?? string.Empty;
}

/// <summary>
/// 17-character VIN per ISO 3779. Persisted encrypted (ciphertext + blind index); this VO is
/// for validation/normalization only and is NOT the storage model (ADR-006).
/// </summary>
public sealed record Vin
{
    private static readonly char[] Forbidden = ['I', 'O', 'Q'];
    private Vin(string normalized) => Value = normalized;

    public string Value { get; }

    public string Last4 => Value[^4..];

    public static Vin Create(string vin)
    {
        Guard.NotNullOrWhiteSpace(vin, nameof(vin));
        var normalized = vin.Replace(" ", string.Empty, StringComparison.Ordinal)
            .Replace("-", string.Empty, StringComparison.Ordinal)
            .Trim()
            .ToUpperInvariant();

        if (normalized.Length != 17)
        {
            throw new DomainException($"vin.length:{vin}");
        }

        if (normalized.Any(c => Forbidden.Contains(c)))
        {
            throw new DomainException($"vin.forbidden:{vin}");
        }

        if (!normalized.All(char.IsAsciiLetterOrDigit))
        {
            throw new DomainException($"vin.charset:{vin}");
        }

        return new Vin(normalized);
    }

    public override string ToString() => Value;
}

/// <summary>Normalized email address.</summary>
public sealed record Email
{
    private Email(string value) => Value = value;

    public string Value { get; }

    public static Email Create(string email)
    {
        Guard.NotNullOrWhiteSpace(email, nameof(email));
        var normalized = email.Trim().ToLowerInvariant();
        var at = normalized.IndexOf('@', StringComparison.Ordinal);
        if (at <= 0 || at != normalized.LastIndexOf('@') || at == normalized.Length - 1 || normalized.Length > 320)
        {
            throw new DomainException($"email.invalid:{email}");
        }

        return new Email(normalized);
    }

    public override string ToString() => Value;
}

/// <summary>Phone number in a simplified E.164-like form (+ and digits).</summary>
public sealed record PhoneNumber
{
    private PhoneNumber(string value) => Value = value;

    public string Value { get; }

    public static PhoneNumber Create(string phone)
    {
        Guard.NotNullOrWhiteSpace(phone, nameof(phone));
        var digits = new string(phone.Where(c => c is >= '0' and <= '9').ToArray());
        if (digits.Length < 6 || digits.Length > 15)
        {
            throw new DomainException($"phone.invalid:{phone}");
        }

        var normalized = phone.Trim().StartsWith('+') ? $"+{digits}" : digits;
        return new PhoneNumber(normalized);
    }

    public override string ToString() => Value;
}

/// <summary>URL-safe slug: lowercase a-z, 0-9, single hyphens, no leading/trailing hyphen.</summary>
public sealed record Slug
{
    private Slug(string value) => Value = value;

    public string Value { get; }

    public static Slug Create(string slug)
    {
        Guard.NotNullOrWhiteSpace(slug, nameof(slug));
        var normalized = slug.Trim().ToLowerInvariant();
        if (normalized.Length > 200
            || normalized.StartsWith('-')
            || normalized.EndsWith('-')
            || normalized.Contains("--", StringComparison.Ordinal)
            || normalized.Any(c => !(c is >= 'a' and <= 'z' or >= '0' and <= '9' or '-')))
        {
            throw new DomainException($"slug.invalid:{slug}");
        }

        return new Slug(normalized);
    }

    public override string ToString() => Value;
}

/// <summary>A numeric value with a unit of measure (e.g. 150 hp, 4.2 L, 466 liters).</summary>
public sealed record UnitValue
{
    private UnitValue(decimal value, string unit)
    {
        Value = value;
        Unit = unit;
    }

    public decimal Value { get; }

    public string Unit { get; }

    public static UnitValue Create(decimal value, string unit)
    {
        Guard.NotNullOrWhiteSpace(unit, nameof(unit));
        return new UnitValue(value, unit.Trim());
    }
}

/// <summary>Inclusive date range; end must not precede start.</summary>
public sealed record DateRange
{
    private DateRange(DateOnly start, DateOnly end)
    {
        Start = start;
        End = end;
    }

    public DateOnly Start { get; }

    public DateOnly End { get; }

    public static DateRange Create(DateOnly start, DateOnly end)
    {
        if (end < start)
        {
            throw new DomainException("dateRange.end.beforeStart");
        }

        return new DateRange(start, end);
    }

    public bool Contains(DateOnly date) => date >= Start && date <= End;
}

/// <summary>Percentage stored as a fraction (0.0–1.0); e.g. 0.075 for 7.5%.</summary>
public sealed record Percentage
{
    private Percentage(decimal fraction) => Fraction = fraction;

    /// <summary>Fraction, e.g. 0.075 for 7.5%.</summary>
    public decimal Fraction { get; }

    public decimal Percent => Fraction * 100m;

    public static Percentage FromFraction(decimal fraction)
    {
        if (fraction is < 0m or > 1m)
        {
            throw new DomainException("percentage.outOfRange");
        }

        return new Percentage(fraction);
    }

    public static Percentage FromPercent(decimal percent) => FromFraction(percent / 100m);
}
