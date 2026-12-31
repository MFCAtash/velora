using Microsoft.EntityFrameworkCore;

namespace Velora.BuildingBlocks.Infrastructure.Idempotency;

/// <summary>
/// Durable record of one idempotency key and (once complete) the response it produced, in the
/// shared <c>infra</c> schema (ADR-022). Owned by the Catalog migration like the outbox/inbox
/// tables; other modules map it with <c>excludeFromMigrations: true</c>.
/// </summary>
public sealed class IdempotencyKey
{
    /// <summary>Composed key (<c>{method} {path}:{subject}:{header}</c>), unique per authenticated subject.</summary>
    public string Key { get; set; } = string.Empty;

    /// <summary>SHA-256 of method + path + query + full body; a mismatch means the key was reused with a different request.</summary>
    public string RequestHash { get; set; } = string.Empty;

    /// <summary><c>InProgress</c> until the first response is stored, then <c>Completed</c>.</summary>
    public string State { get; set; } = "InProgress";

    public int? ResponseStatus { get; set; }

    public string? ResponseBody { get; set; }

    public string? ResponseContentType { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset ExpiresAt { get; set; }

    public DateTimeOffset? CompletedAt { get; set; }
}

/// <summary>Implemented by a module DbContext that hosts the shared idempotency table.</summary>
public interface IIdempotencyDbContext
{
    DbSet<IdempotencyKey> IdempotencyKeys { get; }
}
