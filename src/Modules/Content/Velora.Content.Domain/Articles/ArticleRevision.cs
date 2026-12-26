namespace Velora.Content.Domain.Articles;

/// <summary>Immutable content snapshot for version history, diff and restore (F6/6B, item 118).</summary>
public sealed class ArticleRevision
{
    private ArticleRevision()
    {
    }

    public ArticleRevision(
        Guid articleId,
        int revisionNumber,
        string snapshotJson,
        string changeSummary,
        string editedBy,
        DateTimeOffset createdAt)
    {
        Id = Guid.CreateVersion7();
        ArticleId = articleId;
        RevisionNumber = revisionNumber;
        SnapshotJson = snapshotJson;
        ChangeSummary = changeSummary;
        EditedBy = editedBy;
        CreatedAt = createdAt;
    }

    public Guid Id { get; private set; }

    public Guid ArticleId { get; private set; }

    public int RevisionNumber { get; private set; }

    public string SnapshotJson { get; private set; } = "{}";

    public string ChangeSummary { get; private set; } = string.Empty;

    public string EditedBy { get; private set; } = string.Empty;

    public DateTimeOffset CreatedAt { get; private set; }
}
