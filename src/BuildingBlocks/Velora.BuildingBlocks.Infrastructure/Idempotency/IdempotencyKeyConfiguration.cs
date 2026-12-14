using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Velora.BuildingBlocks.Infrastructure.Idempotency;

/// <summary>
/// Shared idempotency mapping (schema <c>infra</c>); applied by every module DbContext. The table is
/// created by the Catalog migration (ADR-006 rule 6); the other modules map it with
/// <c>excludeFromMigrations: true</c> so it is never created twice (ADR-022).
/// </summary>
public sealed class IdempotencyKeyConfiguration(bool excludeFromMigrations = false)
    : IEntityTypeConfiguration<IdempotencyKey>
{
    public void Configure(EntityTypeBuilder<IdempotencyKey> builder)
    {
        builder.ToTable("idempotency_keys", "infra", table =>
        {
            if (excludeFromMigrations)
            {
                table.ExcludeFromMigrations();
            }
        });

        builder.HasKey(x => x.Key);
        builder.Property(x => x.Key).HasColumnName("key").HasMaxLength(400);
        builder.Property(x => x.RequestHash).HasColumnName("request_hash").HasMaxLength(64).IsRequired();
        builder.Property(x => x.State).HasColumnName("state").HasMaxLength(16).IsRequired();
        builder.Property(x => x.ResponseStatus).HasColumnName("response_status");
        builder.Property(x => x.ResponseBody).HasColumnName("response_body").HasColumnType("text");
        builder.Property(x => x.ResponseContentType).HasColumnName("response_content_type").HasMaxLength(256);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.CompletedAt).HasColumnName("completed_at").HasColumnType("timestamptz");

        // Supports the scheduled cleanup of expired keys.
        builder.HasIndex(x => x.ExpiresAt).HasDatabaseName("ix_idempotency_keys_expires_at");
    }
}
