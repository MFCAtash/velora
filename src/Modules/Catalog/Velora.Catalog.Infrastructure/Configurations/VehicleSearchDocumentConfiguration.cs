using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Infrastructure.Search;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class VehicleSearchDocumentConfiguration : IEntityTypeConfiguration<VehicleSearchDocument>
{
    public void Configure(EntityTypeBuilder<VehicleSearchDocument> builder)
    {
        builder.ToTable("vehicle_search_documents", "catalog");

        builder.HasKey(x => x.VehicleId);
        builder.Property(x => x.VehicleId)
            .HasColumnName("vehicle_id")
            .HasMaxLength(Vehicle.VehicleIdMaxLength)
            .IsRequired();
        builder.Property(x => x.SearchText).HasColumnName("search_text").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasOne<Vehicle>()
            .WithMany()
            .HasForeignKey(x => x.VehicleId)
            .HasPrincipalKey(x => x.Id)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
