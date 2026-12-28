using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.Listings;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class ListingPriceChangeConfiguration : IEntityTypeConfiguration<ListingPriceChange>
{
    public void Configure(EntityTypeBuilder<ListingPriceChange> builder)
    {
        builder.ToTable("listing_price_changes", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.ListingId).HasColumnName("listing_id").IsRequired();
        builder.Property(x => x.Revision).HasColumnName("revision").IsRequired();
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
        builder.Property(x => x.Variant).HasColumnName("variant").HasMaxLength(200);
        builder.Property(x => x.RequestedBy).HasColumnName("requested_by").HasMaxLength(200).IsRequired();
        builder.Property(x => x.RequestedByUserId).HasColumnName("requested_by_user_id");
        builder.Property(x => x.RequestedAt).HasColumnName("requested_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.ListingId).IsUnique().HasDatabaseName("ux_listing_price_changes_listing");
    }
}
