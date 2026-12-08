using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class UserAlertRuleConfiguration : IEntityTypeConfiguration<UserAlertRuleEntity>
{
    public void Configure(EntityTypeBuilder<UserAlertRuleEntity> builder)
    {
        builder.ToTable("user_alert_rules", "catalog");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(80).IsRequired();
        builder.Property(x => x.ParamsJson).HasColumnName("params").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.UserId).HasDatabaseName("ix_user_alert_rules_user_id");
    }
}

public sealed class UserNotificationConfiguration : IEntityTypeConfiguration<UserNotificationEntity>
{
    public void Configure(EntityTypeBuilder<UserNotificationEntity> builder)
    {
        builder.ToTable("user_notifications", "catalog");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.UserId).HasColumnName("user_id").IsRequired();
        builder.Property(x => x.RuleId).HasColumnName("rule_id").IsRequired();
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(120).IsRequired();
        builder.Property(x => x.Title).HasColumnName("title").HasMaxLength(240).IsRequired();
        builder.Property(x => x.Body).HasColumnName("body").HasMaxLength(500).IsRequired();
        builder.Property(x => x.EventType).HasColumnName("event_type").HasMaxLength(50).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.IsRead).HasColumnName("is_read").IsRequired();
        builder.Property(x => x.ReadAt).HasColumnName("read_at").HasColumnType("timestamptz");

        builder.HasIndex(x => x.UserId).HasDatabaseName("ix_user_notifications_user_id");
        builder.HasIndex(x => new { x.UserId, x.IsRead }).HasDatabaseName("ix_user_notifications_unread");
        builder.HasIndex(x => new { x.RuleId, x.VehicleId, x.EventType }).IsUnique().HasDatabaseName("ux_user_notifications_no_double");
    }
}
