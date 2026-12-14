using System.Net.Sockets;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using Velora.BuildingBlocks.Infrastructure;

namespace Velora.UnitTests.BuildingBlocks;

/// <summary>
/// Startup migrations and seeding retry while PostgreSQL is still accepting connections, so a
/// portable cluster that is a moment late does not crash the API with <c>57P03</c>.
/// </summary>
public sealed class StartupDatabaseRetryTests
{
    private static readonly TimeSpan NoDelay = TimeSpan.Zero;

    /// <summary>Mimics the real "database system is starting up" failure (SQLSTATE 57P03).</summary>
    private static PostgresException StartingUp()
        => new("the database system is starting up", "FATAL", "FATAL", "57P03");

    [Fact]
    public async Task Transient_failure_is_retried_until_it_succeeds()
    {
        var attempts = 0;

        await StartupDatabaseRetry.RunAsync(
            _ =>
            {
                attempts++;
                return attempts < 3
                    ? Task.FromException(StartingUp())
                    : Task.CompletedTask;
            },
            NullLogger.Instance,
            maxAttempts: 5,
            initialDelay: NoDelay);

        Assert.Equal(3, attempts);
    }

    [Fact]
    public async Task Non_transient_failure_is_not_retried()
    {
        var attempts = 0;

        await Assert.ThrowsAsync<InvalidOperationException>(() => StartupDatabaseRetry.RunAsync(
            _ =>
            {
                attempts++;
                return Task.FromException(new InvalidOperationException("configuration is wrong"));
            },
            NullLogger.Instance,
            maxAttempts: 5,
            initialDelay: NoDelay));

        Assert.Equal(1, attempts);
    }

    [Fact]
    public async Task The_last_attempt_rethrows_the_original_exception()
    {
        var attempts = 0;
        var failure = StartingUp();

        var thrown = await Assert.ThrowsAsync<PostgresException>(() => StartupDatabaseRetry.RunAsync(
            _ =>
            {
                attempts++;
                return Task.FromException(failure);
            },
            NullLogger.Instance,
            maxAttempts: 3,
            initialDelay: NoDelay));

        Assert.Equal(3, attempts);
        Assert.Same(failure, thrown);
    }

    [Fact]
    public async Task A_successful_operation_runs_once()
    {
        var attempts = 0;

        await StartupDatabaseRetry.RunAsync(
            _ =>
            {
                attempts++;
                return Task.CompletedTask;
            },
            NullLogger.Instance,
            initialDelay: NoDelay);

        Assert.Equal(1, attempts);
    }

    [Theory]
    [InlineData("08006")]
    [InlineData("53300")]
    [InlineData("57P03")]
    [InlineData("58P01")]
    public void Transient_sqlstate_classes_are_recognised(string sqlState)
    {
        Assert.True(StartupDatabaseRetry.IsTransientSqlState(sqlState));
    }

    [Theory]
    [InlineData("28P01")]
    [InlineData("3D000")]
    [InlineData("42P01")]
    [InlineData("")]
    [InlineData(null)]
    public void Other_sqlstates_are_not_treated_as_transient(string? sqlState)
    {
        Assert.False(StartupDatabaseRetry.IsTransientSqlState(sqlState));
    }

    [Fact]
    public void Socket_and_timeout_failures_are_transient()
    {
        Assert.True(StartupDatabaseRetry.IsTransient(new SocketException(10061)));
        Assert.True(StartupDatabaseRetry.IsTransient(new TimeoutException()));
    }

    [Fact]
    public void Transient_cause_is_found_through_inner_exceptions()
    {
        var wrapped = new InvalidOperationException("outer", StartingUp());

        Assert.True(StartupDatabaseRetry.IsTransient(wrapped));
    }

    [Fact]
    public void A_non_transient_postgres_error_is_not_retried()
    {
        // 28P01 invalid_password — a real misconfiguration that must surface immediately.
        var wrongPassword = new PostgresException("password authentication failed", "FATAL", "FATAL", "28P01");

        Assert.False(StartupDatabaseRetry.IsTransient(wrongPassword));
    }
}
