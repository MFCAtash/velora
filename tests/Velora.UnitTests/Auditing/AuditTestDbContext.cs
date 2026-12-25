using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Audit;

namespace Velora.UnitTests.Auditing;

/// <summary>Opt-in audited aggregate used only by the audit tests.</summary>
public sealed class AuditableWidget : IAuditable
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public string PasswordHash { get; set; } = string.Empty;
}

/// <summary>Non-audited entity: changes must never appear in the audit log.</summary>
public sealed class PlainWidget
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;
}

/// <summary>Minimal context that maps the shared audit table plus the two test entities.</summary>
internal sealed class AuditTestDbContext(DbContextOptions<AuditTestDbContext> options)
    : DbContext(options), IAuditDbContext
{
    public DbSet<AuditableWidget> Widgets => Set<AuditableWidget>();

    public DbSet<PlainWidget> PlainWidgets => Set<PlainWidget>();

    public DbSet<AuditEntry> AuditEntries => Set<AuditEntry>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<AuditableWidget>(b =>
        {
            b.HasKey(x => x.Id);
            b.Property(x => x.Name).HasMaxLength(200);
        });
        modelBuilder.Entity<PlainWidget>(b => b.HasKey(x => x.Id));
        modelBuilder.ApplyAuditInfrastructure(excludeFromMigrations: true);
    }
}
