using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.BuildingBlocks.Infrastructure.Idempotency;

/// <summary>
/// PostgreSQL idempotency store (ADR-022). <see cref="TryReserveAsync"/> is a single
/// <c>INSERT … ON CONFLICT DO NOTHING</c>, so two concurrent requests with the same key cannot both
/// execute; the loser reads the winning row and either replays a finished response, reports the
/// request as in-flight, or flags a body mismatch.
/// </summary>
public sealed class EfIdempotencyStore<TContext>(TContext dbContext, IClock clock) : IIdempotencyStore
    where TContext : DbContext, IIdempotencyDbContext
{
    private const string InProgress = "InProgress";
    private const string Completed = "Completed";
    private const int MaxReserveAttempts = 5;

    private const string InsertSql = """
        INSERT INTO infra.idempotency_keys (key, request_hash, state, created_at, expires_at)
        VALUES (@key, @request_hash, 'InProgress', @created_at, @expires_at)
        ON CONFLICT (key) DO NOTHING;
        """;

    private const string ReadSql = """
        SELECT request_hash, state, response_status, response_body, response_content_type, expires_at
        FROM infra.idempotency_keys
        WHERE key = @key;
        """;

    private const string TakeOverSql = """
        UPDATE infra.idempotency_keys
        SET request_hash = @request_hash,
            state = 'InProgress',
            created_at = @created_at,
            expires_at = @expires_at,
            response_status = NULL,
            response_body = NULL,
            response_content_type = NULL,
            completed_at = NULL
        WHERE key = @key AND expires_at <= @now;
        """;

    private const string CompleteSql = """
        UPDATE infra.idempotency_keys
        SET state = 'Completed',
            response_status = @response_status,
            response_body = @response_body,
            response_content_type = @response_content_type,
            completed_at = @completed_at
        WHERE key = @key AND state = 'InProgress';
        """;

    private const string CompleteFencedSql = """
        UPDATE infra.idempotency_keys
        SET state = 'Completed',
            response_status = @response_status,
            response_body = @response_body,
            response_content_type = @response_content_type,
            completed_at = @completed_at
        WHERE key = @key AND state = 'InProgress' AND created_at = @created_at;
        """;

    private const string ReleaseSql = """
        DELETE FROM infra.idempotency_keys WHERE key = @key AND state = 'InProgress';
        """;

    private const string ReleaseFencedSql = """
        DELETE FROM infra.idempotency_keys WHERE key = @key AND state = 'InProgress' AND created_at = @created_at;
        """;

    public async Task<IdempotencyReservation> TryReserveAsync(
        string key,
        string requestHash,
        TimeSpan ttl,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);
        ArgumentException.ThrowIfNullOrWhiteSpace(requestHash);

        var now = clock.UtcNow;
        var expiresAt = now + ttl;

        for (var attempt = 0; attempt < MaxReserveAttempts; attempt += 1)
        {
            if (await InsertAsync(key, requestHash, now, expiresAt, cancellationToken).ConfigureAwait(false) > 0)
            {
                return new IdempotencyReservation(IdempotencyOutcome.Started, Fence: FenceOf(now));
            }

            var row = await ReadAsync(key, cancellationToken).ConfigureAwait(false);
            if (row is null)
            {
                // The row disappeared between the failed insert and the read (released or cleaned up).
                continue;
            }

            if (row.ExpiresAt <= now)
            {
                if (await TakeOverAsync(key, requestHash, now, expiresAt, cancellationToken).ConfigureAwait(false) > 0)
                {
                    return new IdempotencyReservation(IdempotencyOutcome.Started, Fence: FenceOf(now));
                }

                continue;
            }

            if (!string.Equals(row.RequestHash, requestHash, StringComparison.Ordinal))
            {
                return new IdempotencyReservation(IdempotencyOutcome.Conflict);
            }

            return string.Equals(row.State, Completed, StringComparison.Ordinal)
                ? new IdempotencyReservation(IdempotencyOutcome.Replay, row.Status, row.Body, row.ContentType)
                : new IdempotencyReservation(IdempotencyOutcome.InProgress);
        }

        // Sustained contention or repeated release: report as in-flight so the caller retries rather
        // than risking a duplicate side effect.
        return new IdempotencyReservation(IdempotencyOutcome.InProgress);
    }

    public async Task CompleteAsync(
        string key,
        int statusCode,
        string? body,
        string? contentType,
        string? fence = null,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        await using var command = CreateCommand(fence is null ? CompleteSql : CompleteFencedSql);
        AddParameter(command, "key", key);
        AddParameter(command, "response_status", statusCode);
        AddParameter(command, "response_body", body);
        AddParameter(command, "response_content_type", contentType);
        AddParameter(command, "completed_at", clock.UtcNow);
        if (fence is not null)
        {
            AddParameter(command, "created_at", ParseFence(fence));
        }

        await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    public async Task ReleaseAsync(string key, string? fence = null, CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(key);

        await using var command = CreateCommand(fence is null ? ReleaseSql : ReleaseFencedSql);
        AddParameter(command, "key", key);
        if (fence is not null)
        {
            AddParameter(command, "created_at", ParseFence(fence));
        }

        await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    private static string FenceOf(DateTimeOffset createdAt) =>
        createdAt.ToString("O", System.Globalization.CultureInfo.InvariantCulture);

    private static DateTimeOffset ParseFence(string fence) =>
        DateTimeOffset.Parse(fence, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.RoundtripKind);

    private async Task<int> InsertAsync(string key, string requestHash, DateTimeOffset createdAt, DateTimeOffset expiresAt, CancellationToken cancellationToken)
    {
        await using var command = CreateCommand(InsertSql);
        AddParameter(command, "key", key);
        AddParameter(command, "request_hash", requestHash);
        AddParameter(command, "created_at", createdAt);
        AddParameter(command, "expires_at", expiresAt);
        return await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    private async Task<int> TakeOverAsync(string key, string requestHash, DateTimeOffset now, DateTimeOffset expiresAt, CancellationToken cancellationToken)
    {
        await using var command = CreateCommand(TakeOverSql);
        AddParameter(command, "key", key);
        AddParameter(command, "request_hash", requestHash);
        AddParameter(command, "created_at", now);
        AddParameter(command, "expires_at", expiresAt);
        AddParameter(command, "now", now);
        return await ExecuteAsync(command, cancellationToken).ConfigureAwait(false);
    }

    private async Task<IdempotencyRow?> ReadAsync(string key, CancellationToken cancellationToken)
    {
        await using var command = CreateCommand(ReadSql);
        AddParameter(command, "key", key);

        await using var reader = await ExecuteReaderAsync(command, cancellationToken).ConfigureAwait(false);
        if (!await reader.ReadAsync(cancellationToken).ConfigureAwait(false))
        {
            return null;
        }

        var status = await reader.IsDBNullAsync(2, cancellationToken).ConfigureAwait(false) ? (int?)null : reader.GetInt32(2);
        var body = await reader.IsDBNullAsync(3, cancellationToken).ConfigureAwait(false) ? null : reader.GetString(3);
        var contentType = await reader.IsDBNullAsync(4, cancellationToken).ConfigureAwait(false) ? null : reader.GetString(4);

        return new IdempotencyRow(
            reader.GetString(0),
            reader.GetString(1),
            status,
            body,
            contentType,
            reader.GetFieldValue<DateTimeOffset>(5));
    }

    private DbCommand CreateCommand(string sql)
    {
        var command = dbContext.Database.GetDbConnection().CreateCommand();
        command.CommandText = sql;
        return command;
    }

    private async Task<int> ExecuteAsync(DbCommand command, CancellationToken cancellationToken)
    {
        await EnsureOpenAsync(command, cancellationToken).ConfigureAwait(false);
        return await command.ExecuteNonQueryAsync(cancellationToken).ConfigureAwait(false);
    }

    private async Task<DbDataReader> ExecuteReaderAsync(DbCommand command, CancellationToken cancellationToken)
    {
        await EnsureOpenAsync(command, cancellationToken).ConfigureAwait(false);
        return await command.ExecuteReaderAsync(cancellationToken).ConfigureAwait(false);
    }

    private async Task EnsureOpenAsync(DbCommand command, CancellationToken cancellationToken)
    {
        if (command.Connection is null)
        {
            throw new InvalidOperationException("Idempotency command has no connection.");
        }

        if (command.Connection.State != System.Data.ConnectionState.Open)
        {
            await dbContext.Database.OpenConnectionAsync(cancellationToken).ConfigureAwait(false);
        }
    }

    private static void AddParameter(DbCommand command, string name, object? value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = name;
        parameter.Value = value ?? DBNull.Value;
        command.Parameters.Add(parameter);
    }

    private sealed record IdempotencyRow(
        string RequestHash,
        string State,
        int? Status,
        string? Body,
        string? ContentType,
        DateTimeOffset ExpiresAt);
}
