using Velora.BuildingBlocks.Domain;

namespace Velora.Content.Domain.Articles.Events;

/// <summary>
/// Raised when an in-review article is scheduled for publication (F6/6B). The transactional
/// outbox delivers it no earlier than <see cref="ScheduledAt"/>; the due handler re-checks the
/// current schedule so cancelled or rescheduled messages become harmless no-ops.
/// </summary>
public sealed record ArticlePublishScheduled(
    Guid ArticleId,
    DateTimeOffset ScheduledAt,
    DateTimeOffset OccurredAt) : DomainEvent(OccurredAt);
