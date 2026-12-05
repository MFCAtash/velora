using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Infrastructure;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options)
    : DbContext(options), IOutboxDbContext
{
    public DbSet<Brand> Brands => Set<Brand>();

    public DbSet<BrandTranslation> BrandTranslations => Set<BrandTranslation>();

    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema("catalog");
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(CatalogDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }
}
