using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure.Inbox;
using Velora.BuildingBlocks.Infrastructure.Outbox;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Applies the shared <c>infra</c> schema mappings (outbox + inbox) to a module DbContext.
/// Modules own their business tables; these two tables are platform infrastructure (ADR-017).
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
            .ApplyConfiguration(new InboxEntryConfiguration(excludeFromMigrations));
    }
}
