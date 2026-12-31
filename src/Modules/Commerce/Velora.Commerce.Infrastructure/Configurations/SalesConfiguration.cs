using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class PurchaseRequestConfiguration : IEntityTypeConfiguration<PurchaseRequest>
{
    public void Configure(EntityTypeBuilder<PurchaseRequest> builder)
    {
        builder.ToTable("purchase_requests", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id");
        builder.Property(x => x.VehicleId).HasColumnName("vehicle_id").HasMaxLength(200).IsRequired();
        builder.Property(x => x.CustomerName).HasColumnName("customer_name").HasMaxLength(PurchaseRequest.MaxNameLength).IsRequired();
        builder.Property(x => x.CustomerEmail).HasColumnName("customer_email").HasMaxLength(PurchaseRequest.MaxEmailLength).IsRequired();
        builder.Property(x => x.CustomerPhone).HasColumnName("customer_phone").HasMaxLength(PurchaseRequest.MaxPhoneLength).IsRequired();
        builder.Property(x => x.Note).HasColumnName("note").HasMaxLength(PurchaseRequest.MaxNoteLength);
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.AssignedTo).HasColumnName("assigned_to").HasMaxLength(200);
        builder.Property(x => x.FollowUpAt).HasColumnName("follow_up_at").HasColumnType("timestamptz");
        builder.Property(x => x.LostReason).HasColumnName("lost_reason").HasMaxLength(500);
        builder.HasIndex(x => x.OwnerUserId).HasDatabaseName("ix_purchase_requests_owner");
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_purchase_requests_status");
        builder.HasIndex(x => x.VehicleId).HasDatabaseName("ix_purchase_requests_vehicle");
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
    }
}

public sealed class QuotationConfiguration : IEntityTypeConfiguration<Quotation>
{
    public void Configure(EntityTypeBuilder<Quotation> builder)
    {
        builder.ToTable("quotations", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.PurchaseRequestId).HasColumnName("purchase_request_id").IsRequired();
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id");
        builder.Property(x => x.Reference).HasColumnName("reference").HasMaxLength(60).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.SnapshotJson).HasColumnName("snapshot_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.ContentSha256).HasColumnName("content_sha256").HasMaxLength(64).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.RespondedAt).HasColumnName("responded_at").HasColumnType("timestamptz");
        builder.Property(x => x.CreatedBy).HasColumnName("created_by").HasMaxLength(200).IsRequired();
        builder.Property(x => x.RespondedBy).HasColumnName("responded_by").HasMaxLength(200);
        builder.Property(x => x.FinanceConfirmedAt).HasColumnName("finance_confirmed_at").HasColumnType("timestamptz");
        builder.Property(x => x.FinanceConfirmedBy).HasColumnName("finance_confirmed_by").HasMaxLength(200);
        builder.Property(x => x.FinanceConfirmedByUserId).HasColumnName("finance_confirmed_by_user_id");
        builder.Property(x => x.BankTransferReference).HasColumnName("bank_transfer_reference").HasMaxLength(200);
        builder.Property(x => x.FinanceConfirmedAmount).HasColumnName("finance_confirmed_amount").HasPrecision(18, 2);
        builder.Property(x => x.FinanceConfirmedCurrency).HasColumnName("finance_confirmed_currency").HasMaxLength(3);
        builder.Property(x => x.FinanceProofAssetId).HasColumnName("finance_proof_asset_id").HasMaxLength(200);
        builder.Property(x => x.FinanceProofUrl).HasColumnName("finance_proof_url").HasMaxLength(2048);
        builder.Property(x => x.FinanceBankName).HasColumnName("finance_bank_name").HasMaxLength(200);
        builder.Property(x => x.FinanceSenderName).HasColumnName("finance_sender_name").HasMaxLength(200);
        builder.Property(x => x.FinancePaidAt).HasColumnName("finance_paid_at").HasColumnType("timestamptz");
        builder.Property(x => x.FinanceNotes).HasColumnName("finance_notes").HasMaxLength(2000);
        builder.HasIndex(x => x.BankTransferReference)
            .IsUnique()
            .HasDatabaseName("ux_quotations_bank_transfer_reference")
            .HasFilter("bank_transfer_reference IS NOT NULL");
        builder.HasIndex(x => x.Reference).IsUnique().HasDatabaseName("ux_quotations_reference");
        builder.HasIndex(x => x.PurchaseRequestId).HasDatabaseName("ix_quotations_purchase_request");
        builder.HasIndex(x => x.OwnerUserId).HasDatabaseName("ix_quotations_owner");
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_quotations_status");
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
        builder.HasOne<PurchaseRequest>()
            .WithMany()
            .HasForeignKey(x => x.PurchaseRequestId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class CrmActivityConfiguration : IEntityTypeConfiguration<CrmActivity>
{
    public void Configure(EntityTypeBuilder<CrmActivity> builder)
    {
        builder.ToTable("crm_activities", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.PurchaseRequestId).HasColumnName("purchase_request_id").IsRequired();
        builder.Property(x => x.Type).HasColumnName("type").HasMaxLength(60).IsRequired();
        builder.Property(x => x.Actor).HasColumnName("actor").HasMaxLength(200);
        builder.Property(x => x.Summary).HasColumnName("summary").HasMaxLength(2000);
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.HasIndex(x => x.PurchaseRequestId).HasDatabaseName("ix_crm_activities_purchase_request");
        builder.HasOne<PurchaseRequest>()
            .WithMany()
            .HasForeignKey(x => x.PurchaseRequestId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
