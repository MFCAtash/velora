using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.BuildingBlocks.Infrastructure.Inbox;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Content.Domain.Articles;

namespace Velora.Content.Infrastructure;

/// <summary>
/// Content module persistence (F6/6B, C2). Owns <c>content</c> schema tables only; articles never
/// live in Catalog. Shared <c>infra</c> tables are mapped so change-audit, outbox and inbox writes
/// participate in the same transaction (ADR-017, ADR-019).
/// </summary>
public sealed class ContentDbContext(DbContextOptions<ContentDbContext> options)
    : DbContext(options), IOutboxDbContext, IInboxDbContext, IAuditDbContext
{
    public DbSet<Article> Articles => Set<Article>();

    public DbSet<ArticleTranslation> ArticleTranslations => Set<ArticleTranslation>();

    public DbSet<ArticleRevision> ArticleRevisions => Set<ArticleRevision>();

    public DbSet<ArticlePublication> ArticlePublications => Set<ArticlePublication>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<InboxEntry> InboxEntries => Set<InboxEntry>();

    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema("content");
        modelBuilder.ApplySharedInfrastructure(excludeFromMigrations: true);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ContentDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
