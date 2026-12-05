namespace Velora.BuildingBlocks.Contracts;

/// <summary>
/// Base contract for messages exchanged between modules through the outbox.
/// Integration events are versioned, immutable, and serialized with the web defaults.
/// </summary>
public abstract record IntegrationEvent
{
    public Guid EventId { get; init; } = Guid.CreateVersion7();

    public DateTimeOffset OccurredAt { get; init; } = DateTimeOffset.UtcNow;

    public Guid? CorrelationId { get; init; }

    public Guid? CausationId { get; init; }

    /// <summary>
    /// Stable event name used on the wire. Defaults to the type name.
    /// </summary>
    public virtual string EventName => GetType().Name;
}
