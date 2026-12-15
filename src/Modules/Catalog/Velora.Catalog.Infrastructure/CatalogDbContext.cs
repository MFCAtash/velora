using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Audit;
using Velora.BuildingBlocks.Infrastructure.Idempotency;
using Velora.BuildingBlocks.Infrastructure.Inbox;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Domain.Brands;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options)
    : DbContext(options), IOutboxDbContext, IInboxDbContext, IAuditDbContext, IIdempotencyDbContext
{
    public DbSet<Brand> Brands => Set<Brand>();

    public DbSet<BrandTranslation> BrandTranslations => Set<BrandTranslation>();

    public DbSet<Vehicle> Vehicles => Set<Vehicle>();

    public DbSet<VehicleMedia> VehicleMedia => Set<VehicleMedia>();

    public DbSet<VehicleModel> VehicleModels => Set<VehicleModel>();

    public DbSet<VehicleGeneration> VehicleGenerations => Set<VehicleGeneration>();

    public DbSet<VehicleTrim> VehicleTrims => Set<VehicleTrim>();

    public DbSet<VehicleTrimYear> VehicleTrimYears => Set<VehicleTrimYear>();

    public DbSet<SpecificationDefinition> SpecificationDefinitions => Set<SpecificationDefinition>();

    public DbSet<VehicleSpecification> VehicleSpecifications => Set<VehicleSpecification>();

    public DbSet<VehicleFeatureDefinition> FeatureDefinitions => Set<VehicleFeatureDefinition>();

    public DbSet<FeatureCategory> FeatureCategories => Set<FeatureCategory>();

    public DbSet<VehicleFeatureCategory> FeatureCategoryAssignments => Set<VehicleFeatureCategory>();

    public DbSet<TrimYearFeature> TrimYearFeatures => Set<TrimYearFeature>();

    public DbSet<VehicleModelTranslation> VehicleModelTranslations => Set<VehicleModelTranslation>();

    public DbSet<VehicleGenerationTranslation> VehicleGenerationTranslations => Set<VehicleGenerationTranslation>();

    public DbSet<VehicleTrimTranslation> VehicleTrimTranslations => Set<VehicleTrimTranslation>();

    public DbSet<VehicleImportBatch> VehicleImportBatches => Set<VehicleImportBatch>();

    public DbSet<EngagementEventEntity> EngagementEvents => Set<EngagementEventEntity>();

    public DbSet<UserCollectionEntity> UserCollections => Set<UserCollectionEntity>();

    public DbSet<UserCollectionVehicleEntity> UserCollectionVehicles => Set<UserCollectionVehicleEntity>();

    public DbSet<UserSavedSearchEntity> UserSavedSearches => Set<UserSavedSearchEntity>();

    public DbSet<UserAlertRuleEntity> UserAlertRules => Set<UserAlertRuleEntity>();

    public DbSet<UserNotificationEntity> UserNotifications => Set<UserNotificationEntity>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    public DbSet<InboxEntry> InboxEntries => Set<InboxEntry>();

    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

    public DbSet<IdempotencyKey> IdempotencyKeys => Set<IdempotencyKey>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema("catalog");
        modelBuilder.ApplySharedInfrastructure();
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CatalogDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
