using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Infrastructure.Outbox;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Implemented by a module DbContext that writes to the shared outbox table.
/// </summary>
public interface IOutboxDbContext
{
    DbSet<OutboxMessage> OutboxMessages { get; }
}
