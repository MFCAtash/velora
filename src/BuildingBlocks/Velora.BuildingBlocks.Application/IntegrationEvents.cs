using System.Text.Json;
using Velora.BuildingBlocks.Contracts;

namespace Velora.BuildingBlocks.Application;

/// <summary>
/// Shared (de)serialization for integration-event payloads. Uses the web JSON defaults
/// (camelCase) so the wire format stays stable and compatible with rows written before
/// the typed contracts existed.
/// </summary>
public static class OutboxJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);

    public static string Serialize<T>(T value) where T : notnull =>
        JsonSerializer.Serialize(value, Options);

    public static T Deserialize<T>(string payload) where T : notnull =>
        JsonSerializer.Deserialize<T>(payload, Options)
        ?? throw new InvalidOperationException(
            $"Outbox payload could not be deserialized into '{typeof(T).Name}'.");
}

/// <summary>
/// Base class for typed outbox consumers. Deserializes the row payload into the
/// integration-event contract and hands the strongly-typed message to
/// <see cref="HandleAsync(TEvent, CancellationToken)"/>.
/// </summary>
/// <remarks>
/// The wire type comes from the contract's <c>MessageType</c> constant, so handlers
/// never compare magic strings and producers/consumers cannot drift (ADR-006 rule 5:
/// cross-module communication only through Contracts and integration events).
/// </remarks>
/// <typeparam name="TEvent">The integration-event contract handled by this consumer.</typeparam>
public abstract class TypedOutboxHandler<TEvent> : IOutboxHandler
    where TEvent : IntegrationEvent
{
    protected TypedOutboxHandler(string messageType)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(messageType);
        MessageType = messageType;
    }

    public string MessageType { get; }

    public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default) =>
        HandleAsync(OutboxJson.Deserialize<TEvent>(message.Payload), cancellationToken);

    public abstract Task HandleAsync(TEvent message, CancellationToken cancellationToken = default);
}
