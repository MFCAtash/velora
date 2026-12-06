using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Shared outbox mapping (schema <c>infra</c>); applied by every module DbContext.
/// A module whose migrations run after Catalog can pass <c>excludeFromMigrations</c>
/// so it maps the table without trying to create it twice.
/// </summary>
public sealed class OutboxMessageConfiguration(bool excludeFromMigrations = false)
    : IEntityTypeConfiguration<OutboxMessage>
{
    public void Configure(EntityTypeBuilder<OutboxMessage> builder)
    {
        builder.ToTable("outbox_messages", "infra", table =>
        {
            if (excludeFromMigrations)
            {
                table.ExcludeFromMigrations();
            }
        });
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Module).HasColumnName("module").HasMaxLength(64).IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasMaxLength(256).IsRequired();
        builder.Property(x => x.Payload).HasColumnName("payload").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.OccurredAt).HasColumnName("occurred_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ProcessedAt).HasColumnName("processed_at").HasColumnType("timestamptz");
        builder.Property(x => x.DeadLetteredAt).HasColumnName("dead_lettered_at").HasColumnType("timestamptz");
        builder.Property(x => x.Attempts).HasColumnName("attempts").HasDefaultValue(0).IsRequired();
        builder.Property(x => x.NextAttemptAt).HasColumnName("next_attempt_at").HasColumnType("timestamptz");
        builder.Property(x => x.LockedUntil).HasColumnName("locked_until").HasColumnType("timestamptz");
        builder.Property(x => x.LockedBy).HasColumnName("locked_by").HasMaxLength(64);
        builder.Property(x => x.LastError).HasColumnName("last_error").HasMaxLength(4000);
        builder.Property(x => x.CorrelationId).HasColumnName("correlation_id");
        builder.Property(x => x.CausationId).HasColumnName("causation_id");

        // Partial index matching the relay claim predicate; keeps the hot path cheap as the table grows.
        builder.HasIndex(x => x.OccurredAt)
            .HasDatabaseName("ix_outbox_pending")
            .HasFilter("processed_at IS NULL AND dead_lettered_at IS NULL");

        builder.HasIndex(x => x.DeadLetteredAt)
            .HasDatabaseName("ix_outbox_dead_lettered")
            .HasFilter("dead_lettered_at IS NOT NULL");
    }
}
