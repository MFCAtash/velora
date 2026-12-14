using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.BuildingBlocks.Infrastructure.Idempotency;
using Velora.BuildingBlocks.Infrastructure.Inbox;
using Velora.BuildingBlocks.Infrastructure.Outbox;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Applies the shared <c>infra</c> schema mappings (outbox + inbox + audit + idempotency) to a
/// module DbContext. Modules own their business tables; these tables are platform infrastructure
/// (ADR-017, ADR-019, ADR-022).
/// </summary>
public static class PersistenceModelExtensions
{
    public static ModelBuilder ApplySharedInfrastructure(
        this ModelBuilder modelBuilder,
        bool excludeFromMigrations = false)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        return modelBuilder
            .ApplyConfiguration(new OutboxMessageConfiguration(excludeFromMigrations))
            .ApplyConfiguration(new InboxEntryConfiguration(excludeFromMigrations))
            .ApplyConfiguration(new AuditEntryConfiguration(excludeFromMigrations))
            .ApplyConfiguration(new IdempotencyKeyConfiguration(excludeFromMigrations));
    }

    /// <summary>
    /// Maps just the shared audit table. Used by modules that append audit events but do not
    /// participate in the outbox/inbox (Identity).
    /// </summary>
    public static ModelBuilder ApplyAuditInfrastructure(
        this ModelBuilder modelBuilder,
        bool excludeFromMigrations = true)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        return modelBuilder.ApplyConfiguration(new AuditEntryConfiguration(excludeFromMigrations));
    }
}
