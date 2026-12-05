using System.Data.Common;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// PostgreSQL transactional-outbox relay (ADR-017). Claiming uses
/// <c>SELECT … FOR UPDATE SKIP LOCKED</c> plus a per-row lease, so any number of relay
/// instances can run concurrently without dispatching the same message twice.
/// </summary>
/// <remarks>
/// The table is the shared <c>infra.outbox_messages</c> table; every module DbContext maps it, so a
/// single relay instance (over any module's DbContext) drains events for all modules. The SQL is
/// constant text; all values are parameterized.
/// </remarks>
public sealed class EfOutboxRelaySource<TContext>(TContext dbContext, OutboxProcessorOptions options)
    : IOutboxRelaySource
    where TContext : DbContext
{
    private const string ClaimSql = """
        WITH due AS (
            SELECT id
            FROM infra.outbox_messages
            WHERE processed_at IS NULL
              AND dead_lettered_at IS NULL
              AND (next_attempt_at IS NULL OR next_attempt_at <= @now)
              AND (locked_until IS NULL OR locked_until <= @now)
            ORDER BY occurred_at
            LIMIT @batch_size
            FOR UPDATE SKIP LOCKED
        )
        UPDATE infra.outbox_messages AS o
        SET locked_until = @lease_until,
            locked_by = @worker
        FROM due
        WHERE o.id = due.id
        RETURNING o.id, o.module, o.type, o.payload::text, o.occurred_at, o.attempts,
                  o.correlation_id, o.causation_id;
        """;

    private const string MarkProcessedSql = """
        UPDATE infra.outbox_messages
        SET processed_at = @processed_at,
            locked_until = NULL,
            locked_by = NULL
        WHERE id = @id AND processed_at IS NULL;
        """;

    private const string MarkFailedSql = """
        UPDATE infra.outbox_messages
        SET attempts = @attempts,
            last_error = @last_error,
            next_attempt_at = @next_attempt_at,
            dead_lettered_at = @dead_lettered_at,
            locked_until = NULL,
            locked_by = NULL
        WHERE id = @id;
        """;

    /// <summary>Opaque per-process worker identity; deliberately contains no user or machine PII.</summary>
    private static readonly string WorkerId =
        string.Create(CultureInfo.InvariantCulture, $"outbox-{Environment.ProcessId}-{Guid.NewGuid():N}");

    public async Task<IReadOnlyList<OutboxRelayItem>> ClaimBatchAsync(
        int batchSize,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(batchSize);
        var leaseUntil = now + options.LeaseDuration;

        var connection = dbContext.Database.GetDbConnection();
        var wasClosed = connection.State != System.Data.ConnectionState.Open;
        if (wasClosed)
        {
            await dbContext.Database.OpenConnectionAsync(cancellationToken).ConfigureAwait(false);
        }

        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = ClaimSql;
            AddParameter(command, "now", now);
            AddParameter(command, "batch_size", batchSize);
            AddParameter(command, "lease_until", leaseUntil);
            AddParameter(command, "worker", WorkerId);

            var items = new List<OutboxRelayItem>(batchSize);
            await using var reader = await command.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
            while (await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
            {
                items.Add(new OutboxRelayItem(
                    reader.GetFieldValue<Guid>(0),
                    reader.GetString(1),
                    reader.GetString(2),
                    reader.GetString(3),
                    reader.GetFieldValue<DateTimeOffset>(4),
                    reader.GetInt32(5),
                    reader.IsDBNull(6) ? null : reader.GetFieldValue<Guid>(6),
                    reader.IsDBNull(7) ? null : reader.GetFieldValue<Guid>(7)));
            }

            return items;
        }
        finally
        {
            if (wasClosed)
            {
                await dbContext.Database.CloseConnectionAsync().ConfigureAwait(false);
            }
        }
    }

    public async Task MarkProcessedAsync(
        Guid id,
        DateTimeOffset processedAt,
        CancellationToken cancellationToken = default)
    {
        await using var command = dbContext.Database.GetDbConnection().CreateCommand();
        command.CommandText = MarkProcessedSql;
        AddParameter(command, "id", id);
        AddParameter(command, "processed_at", processedAt);
        await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    public async Task MarkFailedAsync(
        Guid id,
        string error,
        int attempts,
        DateTimeOffset nextAttemptAt,
        bool deadLetter,
        CancellationToken cancellationToken = default)
    {
        await using var command = dbContext.Database.GetDbConnection().CreateCommand();
        command.CommandText = MarkFailedSql;
        AddParameter(command, "id", id);
        AddParameter(command, "attempts", attempts);
        AddParameter(command, "last_error", error);
        AddParameter(command, "next_attempt_at", deadLetter ? null : (DateTimeOffset?)nextAttemptAt);
        AddParameter(command, "dead_lettered_at", deadLetter ? nextAttemptAt : (DateTimeOffset?)null);
        await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    private async Task ExecuteAsync(DbCommand command, CancellationToken cancellationToken)
    {
        if (command.Connection is null)
        {
            throw new InvalidOperationException("Relay command has no connection.");
        }

        var wasClosed = command.Connection.State != System.Data.ConnectionState.Open;
        if (wasClosed)
        {
            await dbContext.Database.OpenConnectionAsync(cancellationToken).ConfigureAwait(false);
        }

        try
        {
            await command.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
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
