using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Platform.Domain.FeatureFlags;

namespace Velora.Platform.Infrastructure.Configurations;

public sealed class FeatureFlagConfiguration : IEntityTypeConfiguration<FeatureFlag>
{
    public void Configure(EntityTypeBuilder<FeatureFlag> builder)
    {
        builder.ToTable("feature_flags", "platform", table =>
        {
            table.HasCheckConstraint("ck_feature_flags_rollout", "rollout_percentage BETWEEN 0 AND 100");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Key).HasColumnName("key").HasMaxLength(FeatureFlag.MaxKeyLength).IsRequired();
        builder.Property(x => x.Environment).HasColumnName("environment").HasMaxLength(FeatureFlag.MaxEnvironmentLength).IsRequired();
        builder.Property(x => x.Enabled).HasColumnName("enabled").IsRequired();
        builder.Property(x => x.RolloutPercentage).HasColumnName("rollout_percentage").IsRequired();
        builder.Property(x => x.AllowedRoles).HasColumnName("allowed_roles").HasColumnType("text[]").IsRequired();
        builder.Property(x => x.KillSwitch).HasColumnName("kill_switch").IsRequired();
        builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(FeatureFlag.MaxDescriptionLength);
        builder.Property(x => x.IsPublic).HasColumnName("is_public").IsRequired();
        builder.Property(x => x.Version).HasColumnName("version").IsConcurrencyToken().IsRequired();
        builder.Property(x => x.UpdatedBy).HasColumnName("updated_by").HasMaxLength(FeatureFlag.MaxUpdatedByLength).IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.Key, x.Environment })
            .IsUnique()
            .HasDatabaseName("ux_feature_flags_key_environment");
        builder.HasIndex(x => new { x.Environment, x.IsPublic })
            .HasDatabaseName("ix_feature_flags_environment_public");
    }
}
