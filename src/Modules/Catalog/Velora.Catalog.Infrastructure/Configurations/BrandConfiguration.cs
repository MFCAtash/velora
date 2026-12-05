using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class BrandConfiguration : IEntityTypeConfiguration<Brand>
{
    public void Configure(EntityTypeBuilder<Brand> builder)
    {
        builder.ToTable("brands", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(Brand.NameMaxLength).IsRequired();
        builder.Property(x => x.Slug)
            .HasColumnName("slug")
            .HasMaxLength(BrandSlug.MaxLength)
            .HasConversion(slug => slug.Value, value => BrandSlug.Create(value).Value)
            .IsRequired();
        builder.Property(x => x.LogoUrl).HasColumnName("logo_url").HasMaxLength(2048);
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnName("deleted_at").HasColumnType("timestamptz");

        builder.HasIndex(x => x.Slug)
            .IsUnique()
            .HasFilter("deleted_at IS NULL")
            .HasDatabaseName("ux_brands_slug_active");

        builder.HasIndex(x => x.Name).HasDatabaseName("ix_brands_name");

        builder.HasMany(x => x.Translations)
            .WithOne()
            .HasForeignKey("brand_id")
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Translations)
            .UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}
