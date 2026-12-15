using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class VehicleFeatureDefinitionConfiguration : IEntityTypeConfiguration<VehicleFeatureDefinition>
{
    public void Configure(EntityTypeBuilder<VehicleFeatureDefinition> builder)
    {
        builder.ToTable("feature_definitions", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Code).HasColumnName("code").HasMaxLength(VehicleFeatureDefinition.CodeMaxLength).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleFeatureDefinition.NameMaxLength).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.Code)
            .IsUnique()
            .HasDatabaseName("ux_feature_definitions_code");

        builder.HasIndex(x => x.Name)
            .HasDatabaseName("ix_feature_definitions_name");
    }
}

public sealed class FeatureCategoryConfiguration : IEntityTypeConfiguration<FeatureCategory>
{
    public void Configure(EntityTypeBuilder<FeatureCategory> builder)
    {
        builder.ToTable("feature_categories", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Code).HasColumnName("code").HasMaxLength(FeatureCategory.CodeMaxLength).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(FeatureCategory.NameMaxLength).IsRequired();
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.Code)
            .IsUnique()
            .HasDatabaseName("ux_feature_categories_code");
    }
}

public sealed class VehicleFeatureCategoryConfiguration : IEntityTypeConfiguration<VehicleFeatureCategory>
{
    public void Configure(EntityTypeBuilder<VehicleFeatureCategory> builder)
    {
        builder.ToTable("feature_definition_categories", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.FeatureDefinitionId).HasColumnName("feature_definition_id").IsRequired();
        builder.Property(x => x.CategoryId).HasColumnName("category_id").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.FeatureDefinitionId, x.CategoryId })
            .IsUnique()
            .HasDatabaseName("ux_feature_definition_categories_pair");

        builder.HasIndex(x => x.CategoryId)
            .HasDatabaseName("ix_feature_definition_categories_category_id");

        builder.HasOne(x => x.FeatureDefinition)
            .WithMany()
            .HasForeignKey(x => x.FeatureDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Category)
            .WithMany()
            .HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class TrimYearFeatureConfiguration : IEntityTypeConfiguration<TrimYearFeature>
{
    public void Configure(EntityTypeBuilder<TrimYearFeature> builder)
    {
        builder.ToTable("trim_year_features", "catalog", table =>
        {
            table.HasCheckConstraint(
                "ck_trim_year_features_verification",
                "(\"verification_status\" IN ('Unverified', 'Verified', 'Rejected')) "
                + "AND ((\"verification_status\" = 'Unverified' AND \"verified_at\" IS NULL) "
                + "OR (\"verification_status\" IN ('Verified', 'Rejected') "
                + "AND \"verified_at\" IS NOT NULL "
                + "AND \"source_name\" IS NOT NULL "
                + "AND btrim(\"source_name\") <> ''))");
        });

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TrimYearId).HasColumnName("trim_year_id").IsRequired();
        builder.Property(x => x.FeatureDefinitionId).HasColumnName("feature_definition_id").IsRequired();
        builder.Property(x => x.Kind)
            .HasColumnName("kind")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(x => x.SourceName).HasColumnName("source_name").HasMaxLength(TrimYearFeature.SourceNameMaxLength);
        builder.Property(x => x.SourceUrl).HasColumnName("source_url").HasMaxLength(TrimYearFeature.SourceUrlMaxLength);
        builder.Property(x => x.VerificationStatus)
            .HasColumnName("verification_status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(x => x.VerifiedAt).HasColumnName("verified_at").HasColumnType("timestamptz");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.TrimYearId, x.FeatureDefinitionId, x.Kind })
            .IsUnique()
            .HasDatabaseName("ux_trim_year_features_trim_feature_kind");

        builder.HasIndex(x => x.FeatureDefinitionId)
            .HasDatabaseName("ix_trim_year_features_feature_definition_id");

        builder.HasOne(x => x.TrimYear)
            .WithMany()
            .HasForeignKey(x => x.TrimYearId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.FeatureDefinition)
            .WithMany()
            .HasForeignKey(x => x.FeatureDefinitionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
