using Microsoft.EntityFrameworkCore;

namespace Velora.BuildingBlocks.Infrastructure.Inbox;

/// <summary>Durable consumer-side inbox row in the shared <c>infra</c> schema.</summary>
/// <remarks>
/// A unique key on <c>(consumer, message_id)</c> makes "first delivery wins" an atomic insert.
/// At-least-once transport therefore becomes effectively-once per consumer (ADR-017).
/// </remarks>
public sealed class InboxEntry
{
    public long Id { get; set; }

    public Guid MessageId { get; set; }

    public string Consumer { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public DateTimeOffset ReceivedAt { get; set; }

    public DateTimeOffset? ProcessedAt { get; set; }

    /// <summary><c>Processed</c> or <c>Failed</c>.</summary>
    public string Status { get; set; } = "Processed";

    public string? LastError { get; set; }
}

/// <summary>Implemented by a module DbContext that hosts the shared inbox table.</summary>
public interface IInboxDbContext
{
    DbSet<InboxEntry> InboxEntries { get; }
}
