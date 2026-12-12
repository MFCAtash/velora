using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.Orders;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class OrderConfiguration : IEntityTypeConfiguration<Order>
{
    public void Configure(EntityTypeBuilder<Order> builder)
    {
        builder.ToTable("orders", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OrderNumber).HasColumnName("order_number").HasMaxLength(20).IsRequired();
        builder.Property(x => x.QuotationId).HasColumnName("quotation_id").IsRequired();
        builder.Property(x => x.PurchaseRequestId).HasColumnName("purchase_request_id").IsRequired();
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id");
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(Order.MaxVehicleIdLength).IsRequired();
        builder.Property(x => x.BrandName).HasColumnName("brand_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.ModelName).HasColumnName("model_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.ModelYear).HasColumnName("model_year").IsRequired();
        builder.Property(x => x.TrimName).HasColumnName("trim_name").HasMaxLength(200).IsRequired();
        builder.Property(x => x.CustomerName).HasColumnName("customer_name").HasMaxLength(Order.MaxCustomerNameLength).IsRequired();
        builder.Property(x => x.CustomerEmail).HasColumnName("customer_email").HasMaxLength(Order.MaxCustomerEmailLength).IsRequired();
        builder.Property(x => x.CustomerPhone).HasColumnName("customer_phone").HasMaxLength(Order.MaxCustomerPhoneLength).IsRequired();
        builder.Property(x => x.Currency).HasColumnName("currency").HasMaxLength(3).IsRequired();
        builder.Property(x => x.TotalAmount).HasColumnName("total_amount").HasPrecision(18, 2).IsRequired();
        builder.Property(x => x.QuotationReference).HasColumnName("quotation_reference").HasMaxLength(60).IsRequired();
        builder.Property(x => x.BankTransferReference).HasColumnName("bank_transfer_reference").HasMaxLength(200);
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.SagaStep).HasColumnName("saga_step").HasMaxLength(60).IsRequired();
        builder.Property(x => x.VehicleReservedAt).HasColumnName("vehicle_reserved_at").HasColumnType("timestamptz");
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        // One order per quotation; order numbers globally unique.
        builder.HasIndex(x => x.OrderNumber).IsUnique().HasDatabaseName("ux_orders_number");
        builder.HasIndex(x => x.QuotationId).IsUnique().HasDatabaseName("ux_orders_quotation");
        builder.HasIndex(x => x.OwnerUserId).HasDatabaseName("ix_orders_owner");
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_orders_status");
        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_orders_vehicle");

        builder.HasOne<Quotation>()
            .WithMany()
            .HasForeignKey(x => x.QuotationId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<PurchaseRequest>()
            .WithMany()
            .HasForeignKey(x => x.PurchaseRequestId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class OrderStatusHistoryConfiguration : IEntityTypeConfiguration<OrderStatusHistory>
{
    public void Configure(EntityTypeBuilder<OrderStatusHistory> builder)
    {
        builder.ToTable("order_status_history", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OrderId).HasColumnName("order_id").IsRequired();
        builder.Property(x => x.Kind).HasColumnName("kind").HasMaxLength(OrderStatusHistory.MaxKindLength).IsRequired();
        builder.Property(x => x.FromStatus).HasColumnName("from_status").HasMaxLength(20);
        builder.Property(x => x.ToStatus).HasColumnName("to_status").HasMaxLength(20);
        builder.Property(x => x.Actor).HasColumnName("actor").HasMaxLength(OrderStatusHistory.MaxActorLength).IsRequired();
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(OrderStatusHistory.MaxNoteLength);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.OrderId, x.CreatedAt }).HasDatabaseName("ix_order_status_history_order_created");
        builder.HasOne<Order>()
            .WithMany()
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class OrderDeliveryConfiguration : IEntityTypeConfiguration<OrderDelivery>
{
    public void Configure(EntityTypeBuilder<OrderDelivery> builder)
    {
        builder.ToTable("order_deliveries", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OrderId).HasColumnName("order_id").IsRequired();
        builder.Property(x => x.City).HasColumnName("city").HasMaxLength(OrderDelivery.MaxCityLength);
        builder.Property(x => x.Address).HasColumnName("address").HasMaxLength(OrderDelivery.MaxAddressLength);
        builder.Property(x => x.ScheduledAt).HasColumnName("scheduled_at").HasColumnType("timestamptz");
        builder.Property(x => x.Notes).HasColumnName("notes").HasMaxLength(OrderDelivery.MaxNotesLength);
        builder.Property(x => x.UpdatedBy).HasColumnName("updated_by").HasMaxLength(200);
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.OrderId).IsUnique().HasDatabaseName("ux_order_deliveries_order");
        builder.HasOne<Order>()
            .WithMany()
            .HasForeignKey(x => x.OrderId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class OrderNumberCounterConfiguration : IEntityTypeConfiguration<OrderNumberCounter>
{
    public void Configure(EntityTypeBuilder<OrderNumberCounter> builder)
    {
        builder.ToTable("order_number_counters", "commerce");
        builder.HasKey(x => x.Year);
        builder.Property(x => x.Year).HasColumnName("year").IsRequired().ValueGeneratedNever();
        builder.Property(x => x.NextValue).HasColumnName("next_value").IsRequired();
        // Optimistic concurrency via Postgres xmin shadow (same pattern as stock items):
        // concurrent allocations fail SaveChanges and the saga retries safely.
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}
