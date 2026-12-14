using System.Net.Sockets;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Retries an idempotent startup operation (migrations and reference-data seeding) while
/// PostgreSQL is still coming up. A local portable cluster needs a moment before it accepts
/// connections, and can momentarily report <c>57P03 cannot_connect_now</c>; failing fast there
/// produces a confusing crash instead of a short wait.
/// </summary>
/// <remarks>
/// Only transient database failures are retried (see <see cref="IsTransient"/>); configuration,
/// authentication and authorization errors surface immediately. The operation must be safe to
/// run more than once — EF migrations and the reference-data seed both are.
/// </remarks>
public static class StartupDatabaseRetry
{
    public const int DefaultMaxAttempts = 10;
    public static readonly TimeSpan DefaultInitialDelay = TimeSpan.FromSeconds(2);
    public static readonly TimeSpan MaximumDelay = TimeSpan.FromSeconds(30);

    /// <summary>
    /// Runs <paramref name="operation"/>, retrying with exponential backoff while it fails with a
    /// transient database error. The final attempt's exception is rethrown unchanged.
    /// </summary>
    public static async Task RunAsync(
        Func<CancellationToken, Task> operation,
        ILogger logger,
        int maxAttempts = DefaultMaxAttempts,
        TimeSpan? initialDelay = null,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(operation);
        ArgumentNullException.ThrowIfNull(logger);
        ArgumentOutOfRangeException.ThrowIfLessThan(maxAttempts, 1);

        var delay = initialDelay ?? DefaultInitialDelay;

        for (var attempt = 1; ; attempt++)
        {
            try
            {
                await operation(cancellationToken).ConfigureAwait(false);
                return;
            }
            catch (Exception exception) when (attempt < maxAttempts && IsTransient(exception))
            {
                logger.LogWarning(
                    exception,
                    "Database not ready (attempt {Attempt}/{MaxAttempts}); retrying in {DelaySeconds}s.",
                    attempt,
                    maxAttempts,
                    delay.TotalSeconds);

                await Task.Delay(delay, cancellationToken).ConfigureAwait(false);
                delay = TimeSpan.FromSeconds(Math.Min(delay.TotalSeconds * 2, MaximumDelay.TotalSeconds));
            }
        }
    }

    /// <summary>
    /// True for SQLSTATE classes that PostgreSQL documents as transient: <c>08</c> (connection),
    /// <c>53</c> (insufficient resources), <c>57</c> (operator intervention, incl. <c>57P03</c>),
    /// and <c>58</c> (system error).
    /// </summary>
    public static bool IsTransientSqlState(string? sqlState)
    {
        if (string.IsNullOrEmpty(sqlState) || sqlState.Length < 2)
        {
            return false;
        }

        return sqlState[..2] switch
        {
            "08" or "53" or "57" or "58" => true,
            _ => false,
        };
    }

    /// <summary>True when the failure, or any inner failure, is a transient database error.</summary>
    public static bool IsTransient(Exception exception)
    {
        ArgumentNullException.ThrowIfNull(exception);

        for (var current = exception; current is not null; current = current.InnerException)
        {
            switch (current)
            {
                case TimeoutException:
                case SocketException:
                    return true;
                case PostgresException postgres when IsTransientSqlState(postgres.SqlState):
                    return true;
                case NpgsqlException { IsTransient: true }:
                    return true;
            }
        }

        return false;
    }
}
