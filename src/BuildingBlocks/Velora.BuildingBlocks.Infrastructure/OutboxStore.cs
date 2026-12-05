using System.Text.Json;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;

namespace Velora.BuildingBlocks.Infrastructure;

public sealed class OutboxStore(IOutboxDbContext dbContext, IClock clock) : IOutbox
{
    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web);

    public Task EnqueueAsync(
        string module,
        string type,
        string payload,
        Guid? correlationId = null,
        Guid? causationId = null,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(module);
        ArgumentException.ThrowIfNullOrWhiteSpace(type);

        var message = new OutboxMessage
        {
            Module = module,
            Type = type,
            Payload = payload,
            OccurredAt = clock.UtcNow,
            CorrelationId = correlationId,
            CausationId = causationId
        };

        dbContext.OutboxMessages.Add(message);
        return Task.CompletedTask;
    }

    public Task EnqueueAsync<T>(
        string module,
        string type,
        T payload,
        Guid? correlationId = null,
        Guid? causationId = null,
        CancellationToken cancellationToken = default)
        where T : notnull
        => EnqueueAsync(
            module,
            type,
            JsonSerializer.Serialize(payload, SerializerOptions),
            correlationId,
            causationId,
            cancellationToken);
}
