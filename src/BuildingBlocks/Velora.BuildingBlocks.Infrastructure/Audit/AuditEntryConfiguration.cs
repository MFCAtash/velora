using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>
/// Shared audit mapping (schema <c>infra</c>); applied by every module DbContext.
/// The table is created by the Catalog migration (ADR-006 rule 6); the other modules map it with
/// <c>excludeFromMigrations: true</c> so it is never created twice.
/// </summary>
public sealed class AuditEntryConfiguration(bool excludeFromMigrations = false)
    : IEntityTypeConfiguration<AuditEntry>
{
    public void Configure(EntityTypeBuilder<AuditEntry> builder)
    {
        builder.ToTable("audit_events", "infra", table =>
        {
            if (excludeFromMigrations)
            {
                table.ExcludeFromMigrations();
            }
        });
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").UseIdentityAlwaysColumn();
        builder.Property(x => x.OccurredAt).HasColumnName("occurred_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.Category).HasColumnName("category").HasMaxLength(32).IsRequired();
        builder.Property(x => x.Module).HasColumnName("module").HasMaxLength(64).IsRequired();
        builder.Property(x => x.ActorUserId).HasColumnName("actor_user_id");
        builder.Property(x => x.ActorLabel).HasColumnName("actor_label").HasMaxLength(256);
        builder.Property(x => x.Action).HasColumnName("action").HasMaxLength(128).IsRequired();
        builder.Property(x => x.Resource).HasColumnName("resource").HasMaxLength(128).IsRequired();
        builder.Property(x => x.ResourceId).HasColumnName("resource_id").HasMaxLength(256);
        builder.Property(x => x.Outcome).HasColumnName("outcome").HasMaxLength(64).IsRequired();
        builder.Property(x => x.CorrelationId).HasColumnName("correlation_id").HasMaxLength(128);
        builder.Property(x => x.IpAddress).HasColumnName("ip_address").HasMaxLength(64);
        builder.Property(x => x.Changes).HasColumnName("changes").HasColumnType("jsonb");
        builder.Property(x => x.PreviousHash).HasColumnName("previous_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.EventHash).HasColumnName("event_hash").HasMaxLength(64).IsRequired();

        builder.HasIndex(x => x.OccurredAt).HasDatabaseName("ix_audit_events_occurred_at");
        builder.HasIndex(x => new { x.Category, x.OccurredAt }).HasDatabaseName("ix_audit_events_category_occurred_at");
        builder.HasIndex(x => x.ActorUserId).HasDatabaseName("ix_audit_events_actor_user_id");
        builder.HasIndex(x => x.EventHash).IsUnique().HasDatabaseName("ux_audit_events_event_hash");
    }
}
