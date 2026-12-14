using Microsoft.EntityFrameworkCore;

namespace Velora.BuildingBlocks.Infrastructure.Audit;

/// <summary>Implemented by a module DbContext that appends to the shared audit table.</summary>
public interface IAuditDbContext
{
    DbSet<AuditEntry> AuditEntries { get; }
}
