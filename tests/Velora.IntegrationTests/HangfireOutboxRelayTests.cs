using System.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Api;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// Proves the Hangfire outbox adapter against real PostgreSQL: Hangfire creates its own schema,
/// registers exactly the single recurring dispatcher job on the dedicated queue, executes it on
/// its server to drain real outbox rows, and reports healthy readiness once a server is alive.
/// </summary>
[DatabaseReset]
public sealed class HangfireOutboxRelayTests
{
    private static readonly TimeSpan WaitTimeout = TimeSpan.FromSeconds(60);

    [DatabaseFact]
    public async Task Recurring_hangfire_dispatcher_drains_outbox_without_per_message_jobs()
    {
        var connectionString = VeloraApiFactory.ConnectionStringFor(typeof(HangfireOutboxRelayTests));
        var handler = new RecordingHandler();
        var builder = Host.CreateApplicationBuilder();
        builder.Configuration.Sources.Clear();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:Catalog"] = connectionString,
            ["Outbox:Enabled"] = "true",
            ["Outbox:RelayMode"] = "Hangfire",
            ["Outbox:BatchSize"] = "50",
            ["Outbox:Hangfire:Cron"] = "* * * * *",
            ["Outbox:Hangfire:QueueName"] = "outbox",
            ["Outbox:Hangfire:SchemaName"] = "hangfire",
            ["Outbox:Hangfire:WorkerCount"] = "1",
            ["Outbox:Hangfire:MaxBatchesPerPass"] = "100",
            ["Media:StorePath"] = Path.Combine(Path.GetTempPath(), "velora-media-tests", nameof(HangfireOutboxRelayTests)),
        });
        builder.Logging.ClearProviders();
        builder.Services.AddBuildingBlocksInfrastructure();
        builder.Services.AddCatalogModule(builder.Configuration);
        builder.Services.AddSingleton(handler);
        builder.Services.AddSingleton<IOutboxHandler>(sp => sp.GetRequiredService<RecordingHandler>());

        using var host = builder.Build();

        // Enqueue more than one row: the single recurring dispatcher drains all of them.
        var expectedIds = new List<Guid>();
        using (var scope = host.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            var outbox = scope.ServiceProvider.GetRequiredService<IOutbox>();
            for (var i = 0; i < 5; i++)
            {
                await outbox.EnqueueAsync("Catalog", RecordingHandler.ProbeType, new { value = i });
            }

            await db.SaveChangesAsync();
            expectedIds.AddRange(await db.OutboxMessages.AsNoTracking().Select(m => m.Id).ToListAsync());
        }

        Assert.Equal(5, expectedIds.Count);

        await host.StartAsync();
        try
        {
            var recurringJobs = host.Services.GetRequiredService<Hangfire.IRecurringJobManager>();
            recurringJobs.Trigger(OutboxHangfireJob.RecurringJobId);

            await WaitUntilAsync(
                async () =>
                {
                    using var scope = host.Services.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
                    var pending = await db.OutboxMessages.AsNoTracking()
                        .CountAsync(m => expectedIds.Contains(m.Id) && m.ProcessedAt == null);
                    return pending == 0;
                },
                "outbox rows were not drained by the Hangfire dispatcher");

            // Exactly the single recurring job exists; no per-message Hangfire jobs were created.
            await using (var connection = new NpgsqlConnection(connectionString))
            {
                await connection.OpenAsync();

                var tables = new List<string>();
                await using (var command = new NpgsqlCommand(
                    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'hangfire' ORDER BY table_name",
                    connection))
                await using (var reader = await command.ExecuteReaderAsync())
                {
                    while (await reader.ReadAsync()) tables.Add(reader.GetString(0));
                }

                Assert.Contains("job", tables);
                Assert.Contains("jobqueue", tables);
                Assert.Contains("server", tables);
                Assert.Contains("hash", tables);

                await using (var command = new NpgsqlCommand(
                    "SELECT field, value FROM hangfire.hash WHERE key = 'recurring-job:outbox-dispatcher'",
                    connection))
                await using (var reader = await command.ExecuteReaderAsync())
                {
                    var fields = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    while (await reader.ReadAsync())
                    {
                        fields[reader.GetString(0)] = reader.IsDBNull(1) ? string.Empty : reader.GetString(1);
                    }

                    Assert.Contains(fields, pair => pair.Value.Contains(nameof(OutboxHangfireJob), StringComparison.Ordinal));
                    Assert.Contains(fields, pair => pair.Value.Equals("outbox", StringComparison.OrdinalIgnoreCase));
                    Assert.Contains(fields, pair => pair.Value.Equals("* * * * *", StringComparison.Ordinal));
                }

                long jobCount;
                await using (var command = new NpgsqlCommand("SELECT count(*) FROM hangfire.job", connection))
                {
                    jobCount = Convert.ToInt64(await command.ExecuteScalarAsync(), System.Globalization.CultureInfo.InvariantCulture);
                }

                // One triggered execution (plus at most a cron tick crossing a minute boundary)
                // drained all five rows; there is no Job-per-outbox-message.
                Assert.InRange(jobCount, 1, 2);
            }

            // Outbox rows are terminal and the handler saw each message once.
            using (var scope = host.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
                var rows = await db.OutboxMessages.AsNoTracking()
                    .Where(m => expectedIds.Contains(m.Id))
                    .ToListAsync();
                Assert.All(rows, row =>
                {
                    Assert.NotNull(row.ProcessedAt);
                    Assert.Null(row.DeadLetteredAt);
                    Assert.Null(row.LockedUntil);
                });
            }

            Assert.Equal(expectedIds.Order(), handler.SeenIds.Order());

            // Readiness includes the Hangfire server heartbeat check (MinimumAvailableServers = 1).
            await WaitUntilAsync(
                async () =>
                {
                    using var scope = host.Services.CreateScope();
                    var health = scope.ServiceProvider.GetRequiredService<HealthCheckService>();
                    var report = await health.CheckHealthAsync(registration => registration.Tags.Contains("ready"));
                    return report.Status == HealthStatus.Healthy && report.Entries.ContainsKey("hangfire");
                },
                "readiness including the hangfire health check did not become Healthy");
        }
        finally
        {
            await host.StopAsync();
        }
    }

    private static async Task WaitUntilAsync(Func<Task<bool>> condition, string failureMessage)
    {
        var stopwatch = Stopwatch.StartNew();
        while (stopwatch.Elapsed < WaitTimeout)
        {
            if (await condition()) return;
            await Task.Delay(TimeSpan.FromMilliseconds(250));
        }

        Assert.Fail($"{failureMessage} (waited {WaitTimeout.TotalSeconds:F0}s).");
    }

    private sealed class RecordingHandler : IOutboxHandler
    {
        public const string ProbeType = "HangfireProbe";

        private readonly List<Guid> _seenIds = [];

        public string MessageType => ProbeType;

        public IReadOnlyList<Guid> SeenIds
        {
            get
            {
                lock (_seenIds) return _seenIds.ToList();
            }
        }

        public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
        {
            lock (_seenIds) _seenIds.Add(message.Id);
            return Task.CompletedTask;
        }
    }
}
