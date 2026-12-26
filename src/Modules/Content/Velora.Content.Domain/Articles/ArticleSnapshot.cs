using System.Text.Json;
using System.Text.Json.Serialization;

namespace Velora.Content.Domain.Articles;

/// <summary>Serialized translation state stored in article revisions (F6/6B, version history).</summary>
public sealed record ArticleTranslationSnapshot(
    string Locale,
    string Slug,
    string Title,
    string? Summary,
    IReadOnlyList<ArticleBlock> Blocks);

public sealed record ArticleSnapshot(IReadOnlyList<ArticleTranslationSnapshot> Translations);

/// <summary>Deterministic JSON contract shared by revision storage, restore and diffing.</summary>
public static class ArticleSnapshotCodec
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = false,
    };

    public static ArticleSnapshot Capture(IEnumerable<ArticleTranslation> translations)
    {
        ArgumentNullException.ThrowIfNull(translations);
        return new ArticleSnapshot(translations
            .OrderBy(translation => translation.Locale, StringComparer.Ordinal)
            .Select(translation => new ArticleTranslationSnapshot(
                translation.Locale,
                translation.Slug,
                translation.Title,
                translation.Summary,
                translation.ReadBlocks().Select(block => block.Normalize()).ToList()))
            .ToList());
    }

    public static string Serialize(IEnumerable<ArticleTranslation> translations) =>
        JsonSerializer.Serialize(Capture(translations), Options);

    public static string Serialize(ArticleSnapshot snapshot) =>
        JsonSerializer.Serialize(snapshot, Options);

    public static ArticleSnapshot Deserialize(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return new ArticleSnapshot([]);
        }

        try
        {
            return JsonSerializer.Deserialize<ArticleSnapshot>(json, Options)
                ?? new ArticleSnapshot([]);
        }
        catch (JsonException)
        {
            return new ArticleSnapshot([]);
        }
    }
}
