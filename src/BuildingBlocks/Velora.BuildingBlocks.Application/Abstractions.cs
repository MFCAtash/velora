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

public interface IIdempotencyStore
{
    Task<bool> TryReserveAsync(string key, string requestHash, TimeSpan ttl, CancellationToken cancellationToken = default);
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

    /// <summary>Throws <see cref="ForbiddenAccessException"/> when access is denied.</summary>
    void RequireAccess(string resource, string action, Guid? ownerId = null);
}

/// <summary>Object/permission authorization denial; the host maps it to a 403 RFC 9457 problem.</summary>
public sealed class ForbiddenAccessException(string message) : Exception(message);
