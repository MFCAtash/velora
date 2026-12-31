using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Velora.Commerce.Domain.Payments;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure.Configurations;

public sealed class PaymentIntentConfiguration : IEntityTypeConfiguration<PaymentIntent>
{
    public void Configure(EntityTypeBuilder<PaymentIntent> builder)
    {
        builder.ToTable("payment_intents", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.QuotationId).HasColumnName("quotation_id").IsRequired();
        builder.Property(x => x.OwnerUserId).HasColumnName("owner_user_id");
        builder.Property(x => x.Provider).HasColumnName("provider").HasMaxLength(PaymentIntent.MaxProviderLength).IsRequired();
        builder.Property(x => x.ProviderPaymentId).HasColumnName("provider_payment_id").HasMaxLength(PaymentIntent.MaxProviderPaymentIdLength).IsRequired();
        builder.Property(x => x.Kind).HasColumnName("kind").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.Amount).HasColumnName("amount").HasPrecision(18, 2).IsRequired();
        builder.Property(x => x.Currency).HasColumnName("currency").HasMaxLength(3).IsRequired();
        builder.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20).IsRequired();
        builder.Property(x => x.CheckoutUrl).HasColumnName("checkout_url").HasMaxLength(PaymentIntent.MaxCheckoutUrlLength).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnName("created_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnName("updated_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ExpiresAt).HasColumnName("expires_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.PaidAt).HasColumnName("paid_at").HasColumnType("timestamptz");
        builder.Property(x => x.FailureReason).HasColumnName("failure_reason").HasMaxLength(PaymentIntent.MaxFailureReasonLength);
        builder.Property(x => x.RefundedAt).HasColumnName("refunded_at").HasColumnType("timestamptz");
        builder.Property(x => x.RefundReference).HasColumnName("refund_reference").HasMaxLength(PaymentIntent.MaxRefundReferenceLength);
        builder.Property(x => x.DisputedAt).HasColumnName("disputed_at").HasColumnType("timestamptz");
        builder.Property(x => x.DisputeNote).HasColumnName("dispute_note").HasMaxLength(PaymentIntent.MaxDisputeNoteLength);

        // Provider ids are opaque and unique per provider; one active/paid/disputed intent per
        // quotation + kind prevents double charges even under concurrent requests.
        builder.HasIndex(x => new { x.Provider, x.ProviderPaymentId })
            .IsUnique()
            .HasDatabaseName("ux_payment_intents_provider_payment");
        builder.HasIndex(x => new { x.QuotationId, x.Kind })
            .IsUnique()
            .HasDatabaseName("ux_payment_intents_active")
            .HasFilter("status IN ('Pending', 'Paid', 'Disputed')");
        // Optimistic concurrency via Postgres xmin: concurrent webhooks, manual finance actions
        // and the expiry sweeper can never overwrite each other (no lost updates/state regression).
        builder.Property<uint>("xmin").HasColumnName("xmin").IsRowVersion();
        builder.HasIndex(x => x.QuotationId).HasDatabaseName("ix_payment_intents_quotation");
        builder.HasIndex(x => x.OwnerUserId).HasDatabaseName("ix_payment_intents_owner");
        builder.HasIndex(x => x.Status).HasDatabaseName("ix_payment_intents_status");

        builder.HasOne<Quotation>()
            .WithMany()
            .HasForeignKey(x => x.QuotationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class PaymentWebhookReceiptConfiguration : IEntityTypeConfiguration<PaymentWebhookReceipt>
{
    public void Configure(EntityTypeBuilder<PaymentWebhookReceipt> builder)
    {
        builder.ToTable("payment_webhook_receipts", "commerce");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Provider).HasColumnName("provider").HasMaxLength(PaymentWebhookReceipt.MaxProviderLength).IsRequired();
        builder.Property(x => x.ProviderEventId).HasColumnName("provider_event_id").HasMaxLength(PaymentWebhookReceipt.MaxEventIdLength).IsRequired();
        builder.Property(x => x.EventType).HasColumnName("event_type").HasMaxLength(PaymentWebhookReceipt.MaxEventTypeLength).IsRequired();
        builder.Property(x => x.PaymentIntentId).HasColumnName("payment_intent_id");
        builder.Property(x => x.Outcome).HasColumnName("outcome").HasMaxLength(PaymentWebhookReceipt.MaxOutcomeLength).IsRequired();
        builder.Property(x => x.ReceivedAt).HasColumnName("received_at").HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ProcessedAt).HasColumnName("processed_at").HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.Provider, x.ProviderEventId })
            .IsUnique()
            .HasDatabaseName("ux_payment_webhook_receipts_event");
        builder.HasIndex(x => x.PaymentIntentId).HasDatabaseName("ix_payment_webhook_receipts_intent");
        builder.HasOne<PaymentIntent>()
            .WithMany()
            .HasForeignKey(x => x.PaymentIntentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
