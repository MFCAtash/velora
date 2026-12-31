namespace Velora.BuildingBlocks.Application;

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

public interface IOutbox
{
    Task EnqueueAsync(
        string module,
        string type,
        string payload,
        Guid? correlationId = null,
        Guid? causationId = null,
        CancellationToken cancellationToken = default);

    /// <summary>Serializes <paramref name="payload"/> as JSON and enqueues it in the current transaction.</summary>
    Task EnqueueAsync<T>(
        string module,
        string type,
        T payload,
        Guid? correlationId = null,
        Guid? causationId = null,
        CancellationToken cancellationToken = default)
        where T : notnull;
}

public interface ICurrentUser
{
    Guid? UserId { get; }

    string? Email { get; }

    bool IsAuthenticated { get; }
}

/// <summary>Result of attempting to reserve an idempotency key (ADR-022).</summary>
public enum IdempotencyOutcome
{
    /// <summary>The key was free (or its previous reservation expired); the caller owns it and must execute.</summary>
    Started,

    /// <summary>The key already completed with an identical request; replay the stored response.</summary>
    Replay,

    /// <summary>An identical request holds the key and has not finished yet; the caller must not execute.</summary>
    InProgress,

    /// <summary>The key was used with a different request body; the caller must not reuse it.</summary>
    Conflict,
}

/// <summary>
/// The verdict for a reserved key. <see cref="Body"/>/<see cref="StatusCode"/>/<see cref="ContentType"/>
/// carry the stored response for an <see cref="IdempotencyOutcome.Replay"/> so a retry is answered
/// without re-running the command.
/// </summary>
public sealed record IdempotencyReservation(
    IdempotencyOutcome Outcome,
    int? StatusCode = null,
    string? Body = null,
    string? ContentType = null,
    string? Fence = null);

/// <summary>
/// Durable idempotency for mutating endpoints and commands (ADR-022). A key is reserved once, the
/// operation runs at most once, and a same-key retry replays the stored response instead of
/// repeating a side effect. Callers must complete a <see cref="IdempotencyOutcome.Started"/>
/// reservation, or release it when the operation failed and may be retried.
/// </summary>
public interface IIdempotencyStore
{
    /// <summary>
    /// Atomically reserves <paramref name="key"/>. An identical in-flight request yields
    /// <see cref="IdempotencyOutcome.InProgress"/>, a completed one <see cref="IdempotencyOutcome.Replay"/>,
    /// a different body <see cref="IdempotencyOutcome.Conflict"/>.
    /// </summary>
    Task<IdempotencyReservation> TryReserveAsync(string key, string requestHash, TimeSpan ttl, CancellationToken cancellationToken = default);

    /// <summary>
    /// Marks a started reservation as completed and stores the response for replay. When
    /// <paramref name="fence"/> is supplied, a stale owner whose expired reservation was taken
    /// over by a newer request cannot overwrite the newer owner's row.
    /// </summary>
    Task CompleteAsync(string key, int statusCode, string? body, string? contentType, string? fence = null, CancellationToken cancellationToken = default);

    /// <summary>Drops a started reservation whose operation failed, so the caller may retry the key.</summary>
    Task ReleaseAsync(string key, string? fence = null, CancellationToken cancellationToken = default);
}

/// <summary>
/// Resource/action authorization shared by every module endpoint. The Identity module implements
/// it (RBAC matrix + object ownership) so Catalog, Commerce and Inventory never take a project
/// reference on Identity. A denial is a 403, never a 404 leak or a silent success.
/// </summary>
public interface IResourceAuthorization
{
    /// <summary>True when the current caller may perform <paramref name="action"/> on the resource.</summary>
    /// <param name="ownerId">Owner of the object, when the resource is customer-owned; otherwise null.</param>
    bool CanAccess(string resource, string action, Guid? ownerId = null);

    /// <summary>True when the authenticated caller holds the named canonical role.</summary>
    bool IsInRole(string role);

    /// <summary>Throws <see cref="ForbiddenAccessException"/> when access is denied.</summary>
    void RequireAccess(string resource, string action, Guid? ownerId = null);
}

/// <summary>Object/permission authorization denial; the host maps it to a 403 RFC 9457 problem.</summary>
public sealed class ForbiddenAccessException(string message) : Exception(message);
