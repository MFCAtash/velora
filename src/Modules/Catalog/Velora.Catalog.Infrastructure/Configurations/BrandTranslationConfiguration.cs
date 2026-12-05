using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class BrandTranslationConfiguration : IEntityTypeConfiguration<BrandTranslation>
{
    public void Configure(EntityTypeBuilder<BrandTranslation> builder)
    {
        builder.ToTable("brand_translations", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property<Guid>("brand_id").HasColumnName("brand_id").IsRequired();
        builder.Property(x => x.LanguageCode).HasColumnName("language_code").HasMaxLength(10).IsRequired();
        builder.Property(x => x.Name).HasColumnName("name").HasMaxLength(Brand.NameMaxLength).IsRequired();
        builder.Property(x => x.Description).HasColumnName("description").HasMaxLength(2000);

        builder.HasIndex("brand_id", nameof(BrandTranslation.LanguageCode))
            .IsUnique()
            .HasDatabaseName("ux_brand_translations_brand_language");
    }
}
