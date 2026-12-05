using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Infrastructure.Inbox;

/// <summary>
/// PostgreSQL inbox store. <see cref="TryBeginAsync"/> is a single
/// <c>INSERT … ON CONFLICT DO NOTHING</c>, so two concurrent consumers cannot both "win" a message.
/// </summary>
public sealed class EfInboxStore<TContext>(TContext dbContext) : IInboxStore
    where TContext : DbContext, IInboxDbContext
{
    private const string BeginSql = """
        INSERT INTO infra.inbox_messages (message_id, consumer, type, received_at, status)
        VALUES (@message_id, @consumer, @type, @received_at, 'Processed')
        ON CONFLICT (consumer, message_id) DO NOTHING;
        """;

    private const string MarkProcessedSql = """
        UPDATE infra.inbox_messages
        SET processed_at = @processed_at, status = 'Processed'
        WHERE consumer = @consumer AND message_id = @message_id;
        """;

    private const string MarkFailedSql = """
        UPDATE infra.inbox_messages
        SET status = 'Failed', last_error = @last_error
        WHERE consumer = @consumer AND message_id = @message_id;
        """;

    public async Task<bool> TryBeginAsync(
        string consumer,
        Guid messageId,
        string type,
        DateTimeOffset receivedAt,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(consumer);
        ArgumentException.ThrowIfNullOrWhiteSpace(type);

        await using var command = dbContext.Database.GetDbConnection().CreateCommand();
        command.CommandText = BeginSql;
        AddParameter(command, "message_id", messageId);
        AddParameter(command, "consumer", consumer);
        AddParameter(command, "type", type);
        AddParameter(command, "received_at", receivedAt);

        var inserted = await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
        return inserted == 1;
    }

    public async Task MarkProcessedAsync(
        string consumer,
        Guid messageId,
        DateTimeOffset processedAt,
        CancellationToken cancellationToken = default)
    {
        await using var command = dbContext.Database.GetDbConnection().CreateCommand();
        command.CommandText = MarkProcessedSql;
        AddParameter(command, "consumer", consumer);
        AddParameter(command, "message_id", messageId);
        AddParameter(command, "processed_at", processedAt);
        await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    public async Task MarkFailedAsync(
        string consumer,
        Guid messageId,
        string error,
        CancellationToken cancellationToken = default)
    {
        await using var command = dbContext.Database.GetDbConnection().CreateCommand();
        command.CommandText = MarkFailedSql;
        AddParameter(command, "consumer", consumer);
        AddParameter(command, "message_id", messageId);
        AddParameter(command, "last_error", error);
        await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    private async Task<int> ExecuteAsync(DbCommand command, CancellationToken cancellationToken)
    {
        if (command.Connection is null)
        {
            throw new InvalidOperationException("Inbox command has no connection.");
        }

        var wasClosed = command.Connection.State != System.Data.ConnectionState.Open;
        if (wasClosed)
        {
            await dbContext.Database.OpenConnectionAsync(cancellationToken).ConfigureAwait(false);
        }

        try
        {
            return await command.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
        }
        finally
        {
            if (wasClosed)
            {
                await dbContext.Database.CloseConnectionAsync().ConfigureAwait(false);
            }
        }
    }

    private static void AddParameter(DbCommand command, string name, object? value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value ?? DBNull.Value;
        command.Parameters.Add(parameter);
    }
}
