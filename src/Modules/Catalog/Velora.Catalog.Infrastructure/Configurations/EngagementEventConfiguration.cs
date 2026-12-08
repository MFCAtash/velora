using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class EngagementEventConfiguration : IEntityTypeConfiguration<EngagementEventEntity>
{
    public void Configure(EntityTypeBuilder<EngagementEventEntity> builder)
    {
        builder.ToTable("engagement_events", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.EventType).HasColumnName("event_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(120);
        builder.Property(x => x.ResultCount).HasColumnName("result_count");
        builder.Property(x => x.OccurredAt).HasColumnName("occurred_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.OccurredAt).HasDatabaseName("ix_engagement_events_occurred_at");
        builder.HasIndex(x => x.EventType).HasDatabaseName("ix_engagement_events_event_type");
        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_engagement_events_vehicle_id");
    }
}
