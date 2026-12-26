using System.Text.Json;

namespace Velora.Content.Domain.Articles;

/// <summary>Localized article body (F6/6B). One row per article and locale; (locale, slug) is unique.</summary>
public sealed class ArticleTranslation
{
    private ArticleTranslation()
    {
    }

    internal ArticleTranslation(
        Guid articleId,
        string locale,
        string slug,
        string title,
        string? summary,
        IReadOnlyList<ArticleBlock> blocks)
    {
        Id = Guid.CreateVersion7();
        ArticleId = articleId;
        Locale = locale;
        Slug = slug;
        Title = title;
        Summary = summary;
        BlocksJson = SerializeBlocks(blocks);
    }

    public Guid Id { get; private set; }

    public Guid ArticleId { get; private set; }

    public string Locale { get; private set; } = string.Empty;

    public string Slug { get; private set; } = string.Empty;

    public string Title { get; private set; } = string.Empty;

    public string? Summary { get; private set; }

    public string BlocksJson { get; private set; } = "[]";

    public IReadOnlyList<ArticleBlock> ReadBlocks()
    {
        if (string.IsNullOrWhiteSpace(BlocksJson))
        {
            return [];
        }

        try
        {
            return JsonSerializer.Deserialize<List<ArticleBlock>>(BlocksJson, ArticleSnapshotCodec.Options) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private static string SerializeBlocks(IReadOnlyList<ArticleBlock> blocks) =>
        JsonSerializer.Serialize(blocks.Select(block => block.Normalize()).ToList(), ArticleSnapshotCodec.Options);
}
