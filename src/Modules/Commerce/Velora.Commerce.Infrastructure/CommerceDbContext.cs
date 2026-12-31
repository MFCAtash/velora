using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.BuildingBlocks.Infrastructure.Inbox;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Commerce.Domain.Listings;
using Velora.Commerce.Domain.Orders;
using Velora.Commerce.Domain.Payments;
using Velora.Commerce.Domain.Pricing;
using Velora.Commerce.Domain.Sales;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

public sealed class CommerceDbContext(DbContextOptions<CommerceDbContext> options)
    : DbContext(options), IOutboxDbContext, IInboxDbContext, IAuditDbContext
{
    public DbSet<Listing> Listings => Set<Listing>();

    public DbSet<ListingImage> ListingImages => Set<ListingImage>();

    public DbSet<ListingPrice> ListingPrices => Set<ListingPrice>();

    public DbSet<ListingPriceChange> ListingPriceChanges => Set<ListingPriceChange>();

    public DbSet<PriceBookEntry> PriceBookEntries => Set<PriceBookEntry>();

    public DbSet<PurchaseRequest> PurchaseRequests => Set<PurchaseRequest>();

    public DbSet<Quotation> Quotations => Set<Quotation>();

    public DbSet<CrmActivity> CrmActivities => Set<CrmActivity>();

    public DbSet<Order> Orders => Set<Order>();

    public DbSet<OrderStatusHistory> OrderStatusHistories => Set<OrderStatusHistory>();

    public DbSet<OrderDelivery> OrderDeliveries => Set<OrderDelivery>();

    public DbSet<OrderNumberCounter> OrderNumberCounters => Set<OrderNumberCounter>();

    public DbSet<PaymentIntent> PaymentIntents => Set<PaymentIntent>();

    public DbSet<PaymentWebhookReceipt> PaymentWebhookReceipts => Set<PaymentWebhookReceipt>();

    public DbSet<SellerSubmission> SellerSubmissions => Set<SellerSubmission>();

    public DbSet<SellerSubmissionPhoto> SellerSubmissionPhotos => Set<SellerSubmissionPhoto>();

    public DbSet<SellerSubmissionPhotoUpload> SellerSubmissionPhotoUploads => Set<SellerSubmissionPhotoUpload>();

    public DbSet<SellerNotification> SellerNotifications => Set<SellerNotification>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<InboxEntry> InboxEntries => Set<InboxEntry>();

    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema("commerce");
        // Catalog owns the shared `infra` tables; Commerce maps them for the outbox
        // but must not create them again in its own migration.
        modelBuilder.ApplySharedInfrastructure(excludeFromMigrations: true);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CommerceDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
