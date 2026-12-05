namespace Velora.BuildingBlocks.Application;

/// <summary>Provides translated strings for keys per language; falls back gracefully.</summary>
public interface II18n
{
    /// <summary>Translate <paramref name="key"/> for <paramref name="language"/>; fallback to key.</summary>
    string Translate(string key, string language, IReadOnlyDictionary<string, string>? args = null);

    IReadOnlyList<string> SupportedLanguages { get; }

    string DefaultLanguage { get; }
}

/// <summary>Simple in-memory i18n store. Production can be backed by a table or resource files.</summary>
public sealed class InMemoryI18n : II18n
{
    private readonly Dictionary<string, Dictionary<string, string>> _tables = new(StringComparer.OrdinalIgnoreCase);

    public InMemoryI18n(string defaultLanguage = "fa", IEnumerable<string>? supportedLanguages = null)
    {
        DefaultLanguage = defaultLanguage;
        SupportedLanguages = supportedLanguages?.ToList() ?? [defaultLanguage, "en"];
    }

    public string DefaultLanguage { get; }

    public IReadOnlyList<string> SupportedLanguages { get; }

    public void Set(string language, string key, string value)
    {
        if (!_tables.TryGetValue(language, out var table))
        {
            table = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            _tables[language] = table;
        }

        table[key] = value;
    }

    public string Translate(string key, string language, IReadOnlyDictionary<string, string>? args = null)
    {
        var template = Lookup(key, language)
            ?? Lookup(key, DefaultLanguage)
            ?? key;

        if (args is null || args.Count == 0)
        {
            return template;
        }

        foreach (var (name, value) in args)
        {
            template = template.Replace("{" + name + "}", value, StringComparison.Ordinal);
        }

        return template;
    }

    private string? Lookup(string key, string language)
    {
        if (_tables.TryGetValue(language, out var table) && table.TryGetValue(key, out var value))
        {
            return value;
        }

        // language fallback fa-IR -> fa
        var primary = language.Split('-', 2)[0];
        if (_tables.TryGetValue(primary, out table) && table.TryGetValue(key, out value))
        {
            return value;
        }

        return null;
    }
}
