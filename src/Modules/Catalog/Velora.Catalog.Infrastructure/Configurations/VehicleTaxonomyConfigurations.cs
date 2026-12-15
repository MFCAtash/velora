using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class VehicleModelConfiguration : IEntityTypeConfiguration<VehicleModel>
{
    public void Configure(EntityTypeBuilder<VehicleModel> builder)
    {
        builder.ToTable("vehicle_models", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.BrandId).HasColumnName("brand_id").IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleModel.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug)
            .HasColumnName("slug")
            .HasMaxLength(TaxonomySlug.MaxLength)
            .HasConversion(slug => slug.Value, value => TaxonomySlug.Create(value).Value)
            .IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.BrandId, x.Slug })
            .IsUnique()
            .HasDatabaseName("ux_vehicle_models_brand_slug");

        builder.HasOne(x => x.Brand)
            .WithMany()
            .HasForeignKey(x => x.BrandId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.Translations)
            .WithOne()
            .HasForeignKey("model_id")
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Translations)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class VehicleGenerationConfiguration : IEntityTypeConfiguration<VehicleGeneration>
{
    public void Configure(EntityTypeBuilder<VehicleGeneration> builder)
    {
        builder.ToTable("vehicle_generations", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ModelId).HasColumnName("model_id").IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleGeneration.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug)
            .HasColumnName("slug")
            .HasMaxLength(TaxonomySlug.MaxLength)
            .HasConversion(slug => slug.Value, value => TaxonomySlug.Create(value).Value)
            .IsRequired();
        builder.Property(x => x.YearFrom).HasColumnName("year_from");
        builder.Property(x => x.YearTo).HasColumnName("year_to");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.ModelId, x.Slug })
            .IsUnique()
            .HasDatabaseName("ux_vehicle_generations_model_slug");

        builder.HasOne(x => x.Model)
            .WithMany()
            .HasForeignKey(x => x.ModelId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.Translations)
            .WithOne()
            .HasForeignKey("generation_id")
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Translations)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class VehicleTrimConfiguration : IEntityTypeConfiguration<VehicleTrim>
{
    public void Configure(EntityTypeBuilder<VehicleTrim> builder)
    {
        builder.ToTable("vehicle_trims", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.GenerationId).HasColumnName("generation_id").IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleTrim.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug)
            .HasColumnName("slug")
            .HasMaxLength(TaxonomySlug.MaxLength)
            .HasConversion(slug => slug.Value, value => TaxonomySlug.Create(value).Value)
            .IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.GenerationId, x.Slug })
            .IsUnique()
            .HasDatabaseName("ux_vehicle_trims_generation_slug");

        builder.HasOne(x => x.Generation)
            .WithMany()
            .HasForeignKey(x => x.GenerationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasMany(x => x.Translations)
            .WithOne()
            .HasForeignKey("trim_id")
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Translations)
            .UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class VehicleTrimYearConfiguration : IEntityTypeConfiguration<VehicleTrimYear>
{
    public void Configure(EntityTypeBuilder<VehicleTrimYear> builder)
    {
        builder.ToTable("vehicle_trim_years", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.TrimId).HasColumnName("trim_id").IsRequired();
        builder.Property(x => x.Year).HasColumnName("year").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.TrimId, x.Year })
            .IsUnique()
            .HasDatabaseName("ux_vehicle_trim_years_trim_year");

        builder.HasOne(x => x.Trim)
            .WithMany()
            .HasForeignKey(x => x.TrimId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class VehicleModelTranslationConfiguration : IEntityTypeConfiguration<VehicleModelTranslation>
{
    public void Configure(EntityTypeBuilder<VehicleModelTranslation> builder)
    {
        builder.ToTable("vehicle_model_translations", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property<Guid>("model_id").HasColumnName("model_id").IsRequired();
        builder.Property(x => x.LanguageCode).HasColumnName("language_code").HasMaxLength(10).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleModel.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(LocalizedSlug.MaxLength).IsRequired();

        builder.HasIndex("model_id", nameof(VehicleModelTranslation.LanguageCode))
            .IsUnique()
            .HasDatabaseName("ux_vehicle_model_translations_model_language");
    }
}

public sealed class VehicleGenerationTranslationConfiguration : IEntityTypeConfiguration<VehicleGenerationTranslation>
{
    public void Configure(EntityTypeBuilder<VehicleGenerationTranslation> builder)
    {
        builder.ToTable("vehicle_generation_translations", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property<Guid>("generation_id").HasColumnName("generation_id").IsRequired();
        builder.Property(x => x.LanguageCode).HasColumnName("language_code").HasMaxLength(10).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleGeneration.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(LocalizedSlug.MaxLength).IsRequired();

        builder.HasIndex("generation_id", nameof(VehicleGenerationTranslation.LanguageCode))
            .IsUnique()
            .HasDatabaseName("ux_vehicle_generation_translations_generation_language");
    }
}

public sealed class VehicleTrimTranslationConfiguration : IEntityTypeConfiguration<VehicleTrimTranslation>
{
    public void Configure(EntityTypeBuilder<VehicleTrimTranslation> builder)
    {
        builder.ToTable("vehicle_trim_translations", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property<Guid>("trim_id").HasColumnName("trim_id").IsRequired();
        builder.Property(x => x.LanguageCode).HasColumnName("language_code").HasMaxLength(10).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(VehicleTrim.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug).HasColumnName("slug").HasMaxLength(LocalizedSlug.MaxLength).IsRequired();

        builder.HasIndex("trim_id", nameof(VehicleTrimTranslation.LanguageCode))
            .IsUnique()
            .HasDatabaseName("ux_vehicle_trim_translations_trim_language");
    }
}
