using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.BuildingBlocks.Infrastructure.Inbox;

public sealed class InboxEntryConfiguration(bool excludeFromMigrations = false)
    : IEntityTypeConfiguration<InboxEntry>
{
    public void Configure(EntityTypeBuilder<InboxEntry> builder)
    {
        builder.ToTable("inbox_messages", "infra", table =>
        {
            if (excludeFromMigrations)
            {
                table.ExcludeFromMigrations();
            }
        });
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id").UseIdentityAlwaysColumn();
        builder.Property(x => x.MessageId).HasColumnName("message_id").IsRequired();
        builder.Property(x => x.Consumer).HasColumnName("consumer").HasMaxLength(128).IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasMaxLength(256).IsRequired();
        builder.Property(x => x.ReceivedAt).HasColumnName("received_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ProcessedAt).HasColumnName("processed_at").HasColumnType("timestamptz");
        builder.Property(x => x.Status).HasColumnName("status").HasMaxLength(16).IsRequired();
        builder.Property(x => x.LastError).HasColumnName("last_error").HasMaxLength(4000);

        builder.HasIndex(x => new { x.Consumer, x.MessageId })
            .IsUnique()
            .HasDatabaseName("ux_inbox_consumer_message");

        builder.HasIndex(x => x.ReceivedAt).HasDatabaseName("ix_inbox_received_at");
    }
}
