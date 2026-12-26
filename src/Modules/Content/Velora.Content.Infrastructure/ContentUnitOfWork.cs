using System.Text.Json;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Content.Application.Articles;
using Velora.Content.Domain.Articles;
using Velora.Content.Domain.Articles.Events;

namespace Velora.Content.Infrastructure;

/// <summary>
/// Commits the Content module transaction and converts aggregate domain events into outbox rows
/// in the same transaction. Scheduled publication events carry <c>NextAttemptAt</c> so the shared
/// relay only claims them when due (F6/6B).
/// </summary>
public sealed class ContentUnitOfWork(ContentDbContext dbContext) : IContentUnitOfWork
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var articles = dbContext.ChangeTracker
            .Entries<Article>()
            .Where(entry => entry.Entity.DomainEvents.Count > 0)
            .Select(entry => entry.Entity)
            .ToList();
        var events = articles.SelectMany(article => article.DomainEvents).ToList();

        foreach (var domainEvent in events)
        {
            dbContext.OutboxMessages.Add(new OutboxMessage
            {
                Module = "content",
                Type = domainEvent.GetType().Name,
                Payload = JsonSerializer.Serialize(domainEvent, domainEvent.GetType(), SerializerOptions),
                OccurredAt = domainEvent.OccurredAt,
                NextAttemptAt = domainEvent is ArticlePublishScheduled scheduled
                    ? scheduled.ScheduledAt
                    : null,
                CorrelationId = null,
                CausationId = null,
            });
        }

        var affected = await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        foreach (var article in articles)
        {
            article.ClearDomainEvents();
        }

        return affected;
    }
}
