using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class VehicleConfiguration : IEntityTypeConfiguration<Vehicle>
{
    public void Configure(EntityTypeBuilder<Vehicle> builder)
    {
        builder.ToTable("vehicles", "catalog");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("vehicle_id").HasMaxLength(Vehicle.VehicleIdMaxLength).IsRequired();

        builder.Property(x => x.BrandSlug).HasColumnName("brand_slug").HasMaxLength(140).IsRequired();
        builder.Property(x => x.BrandName).HasColumnName("brand_name").HasMaxLength(160).IsRequired();
        builder.Property(x => x.ModelSlug).HasColumnName("model_slug").HasMaxLength(160).IsRequired();
        builder.Property(x => x.ModelName).HasColumnName("model_name").HasMaxLength(160).IsRequired();
        builder.Property(x => x.Generation).HasColumnName("generation").HasMaxLength(160);
        builder.Property(x => x.GenerationYearFrom).HasColumnName("generation_year_from");
        builder.Property(x => x.TrimSlug).HasColumnName("trim_slug").HasMaxLength(160);
        builder.Property(x => x.TrimName).HasColumnName("trim_name").HasMaxLength(160);
        builder.Property(x => x.TrimYearId).HasColumnName("trim_year_id");
        builder.Property(x => x.ModelYear).HasColumnName("model_year").IsRequired();
        builder.Property(x => x.BodyType).HasColumnName("body_type").HasMaxLength(120).IsRequired();
        builder.Property(x => x.FuelType).HasColumnName("fuel_type").HasMaxLength(120).IsRequired();
        builder.Property(x => x.Transmission).HasColumnName("transmission").HasMaxLength(160).IsRequired();
        builder.Property(x => x.Drivetrain).HasColumnName("drivetrain").HasMaxLength(120).IsRequired();
        builder.Property(x => x.EngineDescription).HasColumnName("engine_description").HasMaxLength(400);
        builder.Property(x => x.EngineDisplacementCc).HasColumnName("engine_displacement_cc");
        builder.Property(x => x.PowerHp).HasColumnName("power_hp");
        builder.Property(x => x.TorqueNm).HasColumnName("torque_nm");
        builder.Property(x => x.Acceleration0To100S).HasColumnName("acceleration_0_100_s").HasColumnType("numeric(8,3)");
        builder.Property(x => x.TopSpeedKph).HasColumnName("top_speed_kph");
        builder.Property(x => x.AvailabilityStatus).HasColumnName("availability_status").HasMaxLength(64).IsRequired();
        builder.Property(x => x.Location).HasColumnName("location").HasMaxLength(160);
        builder.Property(x => x.SpecsJson).HasColumnName("specs").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.ProvenanceJson).HasColumnName("provenance").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.VerificationStatus).HasColumnName("verification_status").HasMaxLength(64).IsRequired();
        // optimistic concurrency version + scheduled publish (F5B)
        builder.Property(x => x.Version).HasColumnName("version").HasDefaultValue(1).IsConcurrencyToken().IsRequired();
        builder.Property(x => x.ScheduledPublishAt).HasColumnName("scheduled_publish_at").HasColumnType("timestamptz");
        builder.HasIndex(x => x.ScheduledPublishAt).HasDatabaseName("ix_vehicles_scheduled_publish_at");
        builder.Property(x => x.PublicationStatus)
            .HasColumnName("publication_status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(PublicationStatus.Draft)
            .IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.BrandSlug).HasDatabaseName("ix_vehicles_brand_slug");
        builder.HasIndex(x => x.ModelSlug).HasDatabaseName("ix_vehicles_model_slug");
        builder.HasIndex(x => x.BodyType).HasDatabaseName("ix_vehicles_body_type");
        builder.HasIndex(x => x.FuelType).HasDatabaseName("ix_vehicles_fuel_type");
        builder.HasIndex(x => x.TrimYearId).HasDatabaseName("ix_vehicles_trim_year_id");

        builder.HasOne<VehicleTrimYear>()
            .WithMany()
            .HasForeignKey(x => x.TrimYearId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.Media)
            .WithOne()
            .HasForeignKey(m => m.VehicleId)
            .HasPrincipalKey(x => x.Id)
            .OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Media).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class VehicleMediaConfiguration : IEntityTypeConfiguration<VehicleMedia>
{
    public void Configure(EntityTypeBuilder<VehicleMedia> builder)
    {
        builder.ToTable("vehicle_media", "catalog");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id").UseIdentityAlwaysColumn();
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(Vehicle.VehicleIdMaxLength).IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasMaxLength(32).IsRequired();
        builder.Property(x => x.Angle).HasColumnName("angle").HasMaxLength(64);
        builder.Property(x => x.File).HasColumnName("file").HasMaxLength(1024).IsRequired();
        builder.Property(x => x.Alt).HasColumnName("alt").HasMaxLength(512).IsRequired();
        builder.Property(x => x.Credit).HasColumnName("credit").HasMaxLength(256);
        builder.Property(x => x.License).HasColumnName("license").HasMaxLength(256);
        builder.Property(x => x.SourceUrl).HasColumnName("source_url").HasMaxLength(1024);
        builder.Property(x => x.Verified).HasColumnName("verified").IsRequired();
        builder.Property(x => x.VerifiedBy).HasColumnName("verified_by").HasMaxLength(256);
        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(MediaStatus.Referenced)
            .IsRequired();
        builder.Property(x => x.ContentType).HasColumnName("content_type").HasMaxLength(64);
        builder.Property(x => x.SizeBytes).HasColumnName("size_bytes");
        builder.Property(x => x.Width).HasColumnName("width");
        builder.Property(x => x.Height).HasColumnName("height");
        builder.Property(x => x.OriginalFileName).HasColumnName("original_file_name").HasMaxLength(255);
        builder.Property(x => x.ChecksumSha256).HasColumnName("checksum_sha256").HasMaxLength(64);
        builder.Property(x => x.LicenseExpiresAt).HasColumnName("license_expires_at").HasColumnType("timestamptz");
        builder.Property(x => x.AccentColor).HasColumnName("accent_color").HasMaxLength(7);
        builder.Property(x => x.Blurhash).HasColumnName("blurhash").HasMaxLength(64);
        builder.Property(x => x.VariantsJson).HasColumnName("variants_json").HasColumnType("jsonb").HasDefaultValue("{}").IsRequired();
        builder.Property(x => x.ExifRemoved).HasColumnName("exif_removed").HasDefaultValue(false).IsRequired();

        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_vehicle_media_vehicle_id");
    }
}
