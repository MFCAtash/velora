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
