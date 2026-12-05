namespace Velora.BuildingBlocks.Domain;

/// <summary>One parsed <c>Accept-Language</c> range with quality (RFC 9110).</summary>
public sealed record LanguageRange(string Language, double Quality);

/// <summary>Parses and negotiates <c>Accept-Language</c> headers (RFC 9110 §12.5.4).</summary>
public static class AcceptLanguage
{
    public static IReadOnlyList<LanguageRange> Parse(string? header)
    {
        if (string.IsNullOrWhiteSpace(header))
        {
            return [];
        }

        var ranges = new List<LanguageRange>();
        foreach (var part in header.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var segments = part.Split(';', StringSplitOptions.TrimEntries);
            var language = segments[0];
            if (language.Length == 0)
            {
                continue;
            }

            var quality = 1.0;
            foreach (var parameter in segments.Skip(1))
            {
                if (parameter.StartsWith("q=", StringComparison.OrdinalIgnoreCase)
                    && double.TryParse(parameter[2..], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out var parsed))
                {
                    quality = Math.Clamp(parsed, 0.0, 1.0);
                }
            }

            ranges.Add(new LanguageRange(language, quality));
        }

        return ranges.OrderByDescending(r => r.Quality).ToList();
    }

    /// <summary>Best supported language for a request, else fallback.</summary>
    public static string Negotiate(string? header, IReadOnlyList<string> supported, string fallback)
    {
        var ranges = Parse(header);
        foreach (var range in ranges)
        {
            if (range.Quality <= 0)
            {
                continue;
            }

            if (range.Language == "*")
            {
                return supported.Count > 0 ? supported[0] : fallback;
            }

            var exact = supported.FirstOrDefault(s => s.Equals(range.Language, StringComparison.OrdinalIgnoreCase));
            if (exact is not null)
            {
                return exact;
            }

            var primary = range.Language.Split('-', 2)[0];
            var match = supported.FirstOrDefault(s => s.Split('-', 2)[0].Equals(primary, StringComparison.OrdinalIgnoreCase));
            if (match is not null)
            {
                return match;
            }
        }

        return fallback;
    }
}
