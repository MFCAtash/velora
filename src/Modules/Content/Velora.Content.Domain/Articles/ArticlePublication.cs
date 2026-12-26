namespace Velora.Content.Domain.Articles;

/// <summary>Append-only publication record per locale and article version (F6/6B).</summary>
public sealed class ArticlePublication
{
    private ArticlePublication()
    {
    }

    internal ArticlePublication(
        Guid articleId,
        string locale,
        int version,
        DateTimeOffset publishedAt,
        string publishedBy)
    {
        Id = Guid.CreateVersion7();
        ArticleId = articleId;
        Locale = locale;
        Version = version;
        PublishedAt = publishedAt;
        PublishedBy = publishedBy;
    }

    public Guid Id { get; private set; }

    public Guid ArticleId { get; private set; }

    public string Locale { get; private set; } = string.Empty;

    public int Version { get; private set; }

    public DateTimeOffset PublishedAt { get; private set; }

    public string PublishedBy { get; private set; } = string.Empty;
}
