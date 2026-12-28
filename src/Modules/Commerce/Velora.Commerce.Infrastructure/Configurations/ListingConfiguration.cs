using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class ListingConfiguration : IEntityTypeConfiguration<Listing>
{
    public void Configure(EntityTypeBuilder<Listing> builder)
    {
        builder.ToTable("listings", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Reference).HasColumnName("reference").HasMaxLength(200).IsRequired();
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(200).IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.Currency).HasColumnName("currency").HasMaxLength(3).IsRequired();
        builder.Property(x => x.MarketsCsv).HasColumnName("markets").HasMaxLength(200);
        builder.Property(x => x.LegalApproved).HasColumnName("legal_approved").IsRequired();
        builder.Property(x => x.LegalApprovedBy).HasColumnName("legal_approved_by").HasMaxLength(200);
        builder.Property(x => x.LegalApprovedAt).HasColumnName("legal_approved_at").HasColumnType("timestamptz");
        builder.Property(x => x.Notes).HasColumnName("notes").HasMaxLength(4000);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.Reference).IsUnique().HasDatabaseName("ux_listings_reference");
        builder.HasIndex(x => x.VehicleId).IsUnique().HasDatabaseName("ux_listings_vehicle");
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_listings_status");

        builder.HasOne(x => x.Price)
            .WithOne()
            .HasForeignKey<ListingPrice>(x => x.ListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.PendingPriceChange)
            .WithOne()
            .HasForeignKey<ListingPriceChange>(x => x.ListingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(x => x.Images)
            .WithOne()
            .HasForeignKey("listing_id")
            .OnDelete(DeleteBehavior.Cascade);

        builder.Navigation(x => x.Images)
            .UsePropertyAccessMode(PropertyAccessMode.Field);

        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}

public sealed class ListingPriceConfiguration : IEntityTypeConfiguration<ListingPrice>
{
    public void Configure(EntityTypeBuilder<ListingPrice> builder)
    {
        builder.ToTable("listing_prices", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ListingId).HasColumnName("listing_id").IsRequired();
        builder.Property(x => x.BasePrice).HasColumnName("base_price").HasPrecision(18, 2);
        builder.Property(x => x.MarketPrice).HasColumnName("market_price").HasPrecision(18, 2);
        builder.Property(x => x.EstimatedLandedPrice).HasColumnName("estimated_landed_price").HasPrecision(18, 2);
        builder.Property(x => x.FinalPriceUsd).HasColumnName("final_price_usd").HasPrecision(18, 2);
        builder.Property(x => x.Currency).HasColumnName("currency").HasMaxLength(3).IsRequired();
        builder.Property(x => x.IsEstimated).HasColumnName("is_estimated").IsRequired();
        builder.Property(x => x.Sellable).HasColumnName("sellable").IsRequired();
        builder.Property(x => x.Verified).HasColumnName("verified").IsRequired();
        builder.Property(x => x.VerifiedBy).HasColumnName("verified_by").HasMaxLength(200);
        builder.Property(x => x.VerifiedAt).HasColumnName("verified_at").HasColumnType("timestamptz");
        builder.Property(x => x.Source).HasColumnName("source").HasMaxLength(2000);
        builder.Property(x => x.UpdatedAt).HasColumnName("price_updated_at").HasColumnType("timestamptz");
        builder.Property(x => x.DestinationCountry).HasColumnName("destination_country").HasMaxLength(2);
        builder.Property(x => x.FxRate).HasColumnName("fx_rate").HasPrecision(18, 8);
        builder.Property(x => x.FxFrom).HasColumnName("fx_from").HasMaxLength(3);
        builder.Property(x => x.FxTo).HasColumnName("fx_to").HasMaxLength(3);
        builder.Property(x => x.FxDate).HasColumnName("fx_date");
        builder.Property(x => x.CostsJson).HasColumnName("costs").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.VariantsJson).HasColumnName("variants").HasColumnType("jsonb").IsRequired();

        builder.HasIndex(x => x.ListingId).IsUnique().HasDatabaseName("ux_listing_prices_listing");
    }
}

public sealed class ListingImageConfiguration : IEntityTypeConfiguration<ListingImage>
{
    public void Configure(EntityTypeBuilder<ListingImage> builder)
    {
        builder.ToTable("listing_images", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.File).HasColumnName("file").HasMaxLength(2048).IsRequired();
        builder.Property(x => x.OriginalName).HasColumnName("original_name").HasMaxLength(512).IsRequired();
        builder.Property(x => x.Angle).HasColumnName("angle").HasMaxLength(64).IsRequired();
        builder.Property(x => x.Source).HasColumnName("source").HasMaxLength(200).IsRequired();
        builder.Property(x => x.License).HasColumnName("license").HasMaxLength(200).IsRequired();
        builder.Property(x => x.Verified).HasColumnName("verified").IsRequired();
        builder.Property(x => x.VerifiedBy).HasColumnName("verified_by").HasMaxLength(200);

        builder.HasIndex("listing_id").HasDatabaseName("ix_listing_images_listing");
    }
}
