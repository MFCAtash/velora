using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Infrastructure.Configurations;

public sealed class StockItemConfiguration : IEntityTypeConfiguration<StockItem>
{
    public void Configure(EntityTypeBuilder<StockItem> builder)
    {
        builder.ToTable("stock_items", "inventory");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(120).IsRequired();
        // VIN ciphertext; never clear text; not logged. No PII/secret in clear.
        builder.Property(x => x.VinEncrypted).HasColumnName("vin_encrypted").HasMaxLength(512);
        builder.Property(x => x.Location).HasColumnName("location").HasMaxLength(160).IsRequired();
        builder.Property(x => x.QuantityAvailable).HasColumnName("quantity_available").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        // Domain version (in-memory/tests) not persisted; DB concurrency uses Postgres xmin shadow.
        builder.Ignore(x => x.RowVersion);
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();

        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_stock_items_vehicle_id");

        builder.HasMany(x => x.Movements).WithOne().HasForeignKey(m => m.StockItemId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Movements).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class StockMovementConfiguration : IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<StockMovement> builder)
    {
        builder.ToTable("stock_movements", "inventory");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.StockItemId).HasColumnName("stock_item_id").IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Delta).HasColumnName("delta").IsRequired();
        builder.Property(x => x.Reason).HasColumnName("reason").HasMaxLength(400).IsRequired();
        builder.Property(x => x.OccurredAt).HasColumnName("occurred_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.StockItemId).HasDatabaseName("ix_stock_movements_stock_item_id");
    }
}

public sealed class ReservationConfiguration : IEntityTypeConfiguration<Reservation>
{
    public void Configure(EntityTypeBuilder<Reservation> builder)
    {
        builder.ToTable("reservations", "inventory");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.StockItemId).HasColumnName("stock_item_id").IsRequired();
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(120).IsRequired();
        builder.Property(x => x.Kind).HasColumnName("kind").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key").HasMaxLength(256).IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        // Replay safety: Idempotency-Key unique.
        builder.HasIndex(x => x.IdempotencyKey).IsUnique().HasDatabaseName("ux_reservations_idempotency_key");
        // No double-booking: at most one active reservation per stock unit (partial unique index).
        builder.HasIndex(x => x.StockItemId)
            .IsUnique()
            .HasDatabaseName("ux_reservations_active_per_stock")
            .HasFilter("status IN ('Pending','Confirmed')");
        builder.HasIndex(x => x.ExpiresAt).HasDatabaseName("ix_reservations_expires_at");
    }
}

public sealed class VehicleReservationConfiguration : IEntityTypeConfiguration<VehicleReservation>
{
    public void Configure(EntityTypeBuilder<VehicleReservation> builder)
    {
        builder.ToTable("vehicle_reservations", "inventory");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(VehicleReservation.MaxVehicleIdLength).IsRequired();
        builder.Property(x => x.OrderId).HasColumnName("order_id").IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.IdempotencyKey).HasColumnName("idempotency_key").HasMaxLength(VehicleReservation.MaxIdempotencyKeyLength).IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        // Replay safety: one reservation per saga attempt key.
        builder.HasIndex(x => x.IdempotencyKey).IsUnique().HasDatabaseName("ux_vehicle_reservations_idempotency_key");
        // No double-booking: at most one active reservation per vehicle (ADR-015).
        builder.HasIndex(x => x.VehicleId)
            .IsUnique()
            .HasDatabaseName("ux_vehicle_reservations_active_per_vehicle")
            .HasFilter("status = 'Active'");
        builder.HasIndex(x => x.OrderId).HasDatabaseName("ix_vehicle_reservations_order_id");
        builder.HasIndex(x => x.ExpiresAt).HasDatabaseName("ix_vehicle_reservations_expires_at");
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}

public sealed class VehicleInspectionConfiguration : IEntityTypeConfiguration<VehicleInspection>
{
    public void Configure(EntityTypeBuilder<VehicleInspection> builder)
    {
        builder.ToTable("vehicle_inspections", "inventory", table =>
        {
            table.HasCheckConstraint(
                "ck_vehicle_inspections_score",
                "\"score\" IS NULL OR (\"score\" >= 0 AND \"score\" <= 100)");
            table.HasCheckConstraint(
                "ck_vehicle_inspections_inspector",
                "btrim(\"inspector_name\") <> ''");
        });

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id")
            .HasMaxLength(VehicleInspection.MaxVehicleIdLength).IsRequired();
        // Nullable by design: an unscored inspection stays null, never a guessed number.
        builder.Property(x => x.Score).HasColumnName("score");
        builder.Property(x => x.InspectorName).HasColumnName("inspector_name")
            .HasMaxLength(VehicleInspection.MaxInspectorNameLength).IsRequired();
        builder.Property(x => x.InspectedOn).HasColumnName("inspected_on").HasColumnType("date").IsRequired();
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(VehicleInspection.MaxNoteLength);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        // One current report per physical vehicle (unit 4).
        builder.HasIndex(x => x.VehicleId).IsUnique().HasDatabaseName("ux_vehicle_inspections_vehicle_id");
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();

        builder.HasMany(x => x.Items).WithOne().HasForeignKey(i => i.InspectionId).OnDelete(DeleteBehavior.Cascade);
        builder.Navigation(x => x.Items).UsePropertyAccessMode(PropertyAccessMode.Field);
    }
}

public sealed class VehicleInspectionItemConfiguration : IEntityTypeConfiguration<VehicleInspectionItem>
{
    public void Configure(EntityTypeBuilder<VehicleInspectionItem> builder)
    {
        builder.ToTable("vehicle_inspection_items", "inventory", table =>
        {
            table.HasCheckConstraint(
                "ck_vehicle_inspection_items_status",
                "\"status\" IN ('Ok','Watch','Attention')");
            table.HasCheckConstraint(
                "ck_vehicle_inspection_items_code",
                "\"code\" IN ('body_paint','tires','glass_mirrors','documents','battery_electrics','interior')");
        });

        builder.HasKey(x => x.Id);
        // Generated on insert so a replaced item discovered through the aggregate collection is
        // tracked as Added (a client-assigned Guid would be mistaken for an existing row).
        builder.Property(x => x.Id).HasColumnName("id").ValueGeneratedOnAdd();
        builder.Property(x => x.InspectionId).HasColumnName("inspection_id").IsRequired();
        builder.Property(x => x.Code).HasColumnName("code")
            .HasMaxLength(VehicleInspection.MaxCodeLength).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.Property(x => x.Detail).HasColumnName("detail").HasMaxLength(VehicleInspection.MaxDetailLength);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.InspectionId).HasDatabaseName("ix_vehicle_inspection_items_inspection_id");
    }
}
