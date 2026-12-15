using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class SpecificationDefinitionConfiguration : IEntityTypeConfiguration<SpecificationDefinition>
{
    public void Configure(EntityTypeBuilder<SpecificationDefinition> builder)
    {
        builder.ToTable("specification_definitions", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Code).HasColumnName("code").HasMaxLength(SpecificationDefinition.CodeMaxLength).IsRequired();
        builder.Property(x => x.Group).HasColumnName("group").HasMaxLength(SpecificationDefinition.GroupMaxLength).IsRequired();
        builder.Property(x => x.ValueType)
            .HasColumnName("value_type")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(x => x.UnitCode).HasColumnName("unit_code").HasMaxLength(SpecificationDefinition.UnitMaxLength);
        builder.Property(x => x.SortOrder).HasColumnName("sort_order").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.Code)
            .IsUnique()
            .HasDatabaseName("ux_specification_definitions_code");

        builder.HasIndex(x => x.Group)
            .HasDatabaseName("ix_specification_definitions_group");
    }
}

public sealed class VehicleSpecificationConfiguration : IEntityTypeConfiguration<VehicleSpecification>
{
    public void Configure(EntityTypeBuilder<VehicleSpecification> builder)
    {
        builder.ToTable("vehicle_specifications", "catalog", table =>
        {
            table.HasCheckConstraint(
                "ck_vehicle_specifications_value_type",
                "(\"value_type\" = 'Numeric' AND \"numeric_value\" IS NOT NULL AND \"text_value\" IS NULL AND \"boolean_value\" IS NULL) "
                + "OR (\"value_type\" = 'Text' AND \"numeric_value\" IS NULL AND \"text_value\" IS NOT NULL AND \"boolean_value\" IS NULL) "
                + "OR (\"value_type\" = 'Boolean' AND \"numeric_value\" IS NULL AND \"text_value\" IS NULL AND \"boolean_value\" IS NOT NULL)");

            table.HasCheckConstraint(
                "ck_vehicle_specifications_verification",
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
        builder.Property(x => x.DefinitionId).HasColumnName("definition_id").IsRequired();
        builder.Property(x => x.ValueType)
            .HasColumnName("value_type")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(x => x.MarketCode)
            .HasColumnName("market_code")
            .HasMaxLength(VehicleSpecification.MarketMaxLength)
            .HasDefaultValue(VehicleSpecification.MarketGlobal)
            .IsRequired();
        builder.Property(x => x.NumericValue).HasColumnName("numeric_value").HasColumnType("numeric(18,4)");
        builder.Property(x => x.TextValue).HasColumnName("text_value").HasMaxLength(VehicleSpecification.TextMaxLength);
        builder.Property(x => x.BooleanValue).HasColumnName("boolean_value");
        builder.Property(x => x.UnitCode).HasColumnName("unit_code").HasMaxLength(SpecificationDefinition.UnitMaxLength);
        builder.Property(x => x.SourceName).HasColumnName("source_name").HasMaxLength(VehicleSpecification.SourceNameMaxLength);
        builder.Property(x => x.SourceUrl).HasColumnName("source_url").HasMaxLength(VehicleSpecification.SourceUrlMaxLength);
        builder.Property(x => x.VerificationStatus)
            .HasColumnName("verification_status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(x => x.VerifiedAt).HasColumnName("verified_at").HasColumnType("timestamptz");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.TrimYearId, x.DefinitionId, x.MarketCode })
            .IsUnique()
            .HasDatabaseName("ux_vehicle_specifications_trim_definition_market");

        builder.HasIndex(x => x.DefinitionId)
            .HasDatabaseName("ix_vehicle_specifications_definition_id");

        builder.HasIndex(x => x.VerificationStatus)
            .HasDatabaseName("ix_vehicle_specifications_verification_status");

        builder.HasOne(x => x.TrimYear)
            .WithMany()
            .HasForeignKey(x => x.TrimYearId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Definition)
            .WithMany()
            .HasForeignKey(x => x.DefinitionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
