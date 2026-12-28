using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Platform.Domain.Drafts;

namespace Velora.Platform.Infrastructure.Configurations;

public sealed class FormDraftConfiguration : IEntityTypeConfiguration<FormDraft>
{
    public void Configure(EntityTypeBuilder<FormDraft> builder)
    {
        builder.ToTable("form_drafts", "platform", table =>
        {
            table.HasCheckConstraint(
                "ck_form_drafts_payload_length",
                $"length(payload::text) BETWEEN 2 AND {FormDraft.MaxPayloadLength}");
            table.HasCheckConstraint(
                "ck_form_drafts_schema_version",
                $"schema_version BETWEEN 1 AND {FormDraft.MaxSchemaVersion}");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id").IsRequired();
        builder.Property(x => x.Key).HasColumnName("key").HasMaxLength(FormDraft.MaxKeyLength).IsRequired();
        builder.Property(x => x.SchemaVersion).HasColumnName("schema_version").IsRequired();
        builder.Property(x => x.Revision).HasColumnName("revision").IsConcurrencyToken().IsRequired();
        builder.Property(x => x.Payload).HasColumnName("payload").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.OwnerUserId, x.Key })
            .IsUnique()
            .HasDatabaseName("ux_form_drafts_owner_key");
        builder.HasIndex(x => x.ExpiresAt)
            .HasDatabaseName("ix_form_drafts_expires_at");
    }
}
