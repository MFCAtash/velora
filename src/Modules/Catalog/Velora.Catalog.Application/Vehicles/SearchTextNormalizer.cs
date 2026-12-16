using System.Text;
using System.Text.RegularExpressions;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Deterministic query normalization shared by vehicle search + suggestions.
/// Mirrors tools/vehicle-data normalizeText, plus Persian diacritics, ZWNJ/ZWJ folding
/// and Arabic→Persian letter equivalence. No external NLP; safe + testable.
/// </summary>
public static class SearchTextNormalizer
{
    private static readonly Regex MultiSpace = new(@"\s+", RegexOptions.Compiled);
    private static readonly Regex ZeroWidth = new("[\\u200B-\\u200F\\u202A-\\u202E]", RegexOptions.Compiled);

    // Arabic + Persian harakat (U+064B..U+0652, U+0670) + Quranic annotation marks.
    private static readonly Regex ArabicDiacritics = new("[\\u064B-\\u0652\\u0670\\u06D6-\\u06ED]", RegexOptions.Compiled);

    public static string Normalize(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;

        var nfkc = value.Normalize(NormalizationForm.FormKC);
        var folded = new StringBuilder(nfkc.Length);
        foreach (var ch in nfkc)
        {
            switch (ch)
            {
                // Arabic→Persian equivalence (ی/ي, ک/ك, ه/ة…)
                case 'ي':       // Arabic Ya
                case 'ى':       // Alef Maqsura
                case 'ﻯ':
                case 'ﻱ':
                case 'ﻲ':
                case 'ﻳ':
                    folded.Append('ی');
                    break;
                case 'ك':       // Arabic Kaf
                case 'ﮎ':
                case 'ﮏ':
                case 'ﮐ':
                case 'ﮑ':
                case 'ﻛ':
                case 'ﻜ':
                case 'ﻙ':
                case 'ﻚ':
                    folded.Append('ک');   // Persian Keheh
                    break;
                case 'ة':
                case 'ۀ':
                    folded.Append('ه');
                    break;
                case 'أ':
                case 'إ':
                case 'آ':
                case 'ٱ':
                    folded.Append('ا');
                    break;
                case 'ؤ':
                    folded.Append('و');
                    break;
                case 'ئ':
                    folded.Append('ی');
                    break;
                case '‌':       // ZWNJ (half-space)
                case '‍':       // ZWJ
                case '‎':       // LTR mark
                case '‏':       // RTL mark
                case '​':       // ZWSP
                    folded.Append(' ');
                    break;
                // Persian (۰..۹) and Arabic-Indic (٠..٩) digits → ASCII, so «m۵» ≡ «m5»
                // and «۲۰۲۶» ≡ «2026». Catalog years/models are stored in ASCII.
                case >= '۰' and <= '۹':
                    folded.Append((char)('0' + (ch - '۰')));
                    break;
                case >= '٠' and <= '٩':
                    folded.Append((char)('0' + (ch - '٠')));
                    break;
                default:
                    folded.Append(ch);
                    break;
            }
        }

        var diacriticFree = ArabicDiacritics.Replace(folded.ToString(), string.Empty);
        var noZeroWidth = ZeroWidth.Replace(diacriticFree, string.Empty);
        var collapsed = MultiSpace.Replace(noZeroWidth, " ").Trim();
        return collapsed.ToLowerInvariant();
    }

    public static string Compact(string? value) => Normalize(value).Replace(" ", string.Empty);

    public static IReadOnlyList<string> Tokenize(string? value)
    {
        var normalized = Normalize(value);
        return string.IsNullOrEmpty(normalized) ? [] : normalized.Split(' ', StringSplitOptions.RemoveEmptyEntries);
    }

    public static string Letters(string? value)
    {
        var normalized = Normalize(value);
        var builder = new StringBuilder(normalized.Length);
        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch)) builder.Append(ch);
        }

        return builder.ToString();
    }
}
