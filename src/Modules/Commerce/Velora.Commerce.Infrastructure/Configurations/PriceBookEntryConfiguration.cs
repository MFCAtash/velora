using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.Pricing;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class PriceBookEntryConfiguration : IEntityTypeConfiguration<PriceBookEntry>
{
    public void Configure(EntityTypeBuilder<PriceBookEntry> builder)
    {
        builder.ToTable("price_book", "commerce");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(200).IsRequired();
        builder.Property(x => x.Variant).HasColumnName("variant").HasMaxLength(200);
        builder.Property(x => x.Currency).HasColumnName("currency").HasMaxLength(3).IsRequired();
        builder.Property(x => x.BasePrice).HasColumnName("base_price").HasPrecision(18, 2);
        builder.Property(x => x.MarketPrice).HasColumnName("market_price").HasPrecision(18, 2);
        builder.Property(x => x.EstimatedLandedPrice).HasColumnName("estimated_landed_price").HasPrecision(18, 2);
        builder.Property(x => x.FinalPriceUsd).HasColumnName("final_price_usd").HasPrecision(18, 2);
        builder.Property(x => x.IsEstimated).HasColumnName("is_estimated").IsRequired();
        builder.Property(x => x.Sellable).HasColumnName("sellable").IsRequired();
        builder.Property(x => x.Verified).HasColumnName("verified").IsRequired();
        builder.Property(x => x.VerifiedBy).HasColumnName("verified_by").HasMaxLength(200);
        builder.Property(x => x.Source).HasColumnName("source").HasMaxLength(2000);
        builder.Property(x => x.PriceUpdatedAt).HasColumnName("price_updated_at").HasColumnType("timestamptz");
        builder.Property(x => x.RecordedAt).HasColumnName("recorded_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.CostsJson).HasColumnName("costs").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.FxJson).HasColumnName("fx").HasColumnType("jsonb").IsRequired();

        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_price_book_vehicle");
        builder.HasIndex(x => x.RecordedAt).HasDatabaseName("ix_price_book_recorded_at");
    }
}
