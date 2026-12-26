using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Content.Domain.Articles;
using Velora.Content.Domain.Articles.Events;

namespace Velora.Content.Infrastructure;

/// <summary>
/// Due handler for <c>ArticlePublishScheduled</c> outbox rows (F6/6B). The delayed row is only
/// claimed at/after the scheduled instant; the handler re-reads the article and publishes only
/// when it is still Scheduled and the current schedule is due, so cancelled or rescheduled
/// messages are harmless no-ops.
/// </summary>
public sealed class ArticleScheduledPublishOutboxHandler(
    ContentDbContext dbContext,
    IClock clock) : IOutboxHandler
{
    public string MessageType => nameof(ArticlePublishScheduled);

    public async Task HandleAsync(
        OutboxRelayItem message,
        CancellationToken cancellationToken = default)
    {
        string? articleId;
        try
        {
            using var document = JsonDocument.Parse(message.Payload);
            articleId = document.RootElement.TryGetProperty("articleId", out var idProperty)
                ? idProperty.GetString()
                : null;
        }
        catch (JsonException)
        {
            return;
        }

        if (!Guid.TryParse(articleId, out var id))
        {
            return;
        }

        var article = await dbContext.Articles
            .Include(item => item.Translations)
            .Include(item => item.Revisions)
            .Include(item => item.Publications)
            .FirstOrDefaultAsync(item => item.Id == id, cancellationToken)
            .ConfigureAwait(false);
        if (article is null || article.ScheduledPublishAt is null)
        {
            return;
        }

        var now = clock.UtcNow;
        if (article.ScheduledPublishAt.Value > now)
        {
            // Stale message for an earlier schedule; the newer delayed row will publish when due.
            return;
        }

        if (article.StatusValue != ArticleStatus.Scheduled)
        {
            return;
        }

        var published = article.Publish(article.UpdatedBy, article.Version, clock);
        if (published.IsSuccess)
        {
            await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }
    }
}
