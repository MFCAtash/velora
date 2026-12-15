using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure.Configurations;

public sealed class VehicleImportBatchConfiguration : IEntityTypeConfiguration<VehicleImportBatch>
{
    public void Configure(EntityTypeBuilder<VehicleImportBatch> builder)
    {
        builder.ToTable("vehicle_import_batches", "catalog");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.FileName).HasColumnName("file_name").HasMaxLength(255).IsRequired();
        builder.Property(x => x.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(x => x.TotalRows).HasColumnName("total_rows").IsRequired();
        builder.Property(x => x.InsertCount).HasColumnName("insert_count").IsRequired();
        builder.Property(x => x.UpdateCount).HasColumnName("update_count").IsRequired();
        builder.Property(x => x.UnchangedCount).HasColumnName("unchanged_count").IsRequired();
        builder.Property(x => x.ErrorCount).HasColumnName("error_count").IsRequired();
        builder.Property(x => x.ReportJson).HasColumnName("report").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.PayloadJson).HasColumnName("payload").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.PriorStateJson).HasColumnName("prior_state").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.AppliedAt).HasColumnName("applied_at").HasColumnType("timestamptz");
        builder.Property(x => x.RolledBackAt).HasColumnName("rolled_back_at").HasColumnType("timestamptz");

        builder.HasIndex(x => x.Status)
            .HasDatabaseName("ix_vehicle_import_batches_status");
    }
}
