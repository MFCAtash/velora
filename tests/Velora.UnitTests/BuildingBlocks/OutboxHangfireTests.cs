using Hangfire;
using Hangfire.Common;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Catalog.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

/// <summary>
/// The Hangfire outbox adapter must never replace the legacy timer by accident and must never
/// schedule one Hangfire job per outbox message: one isolated queue + one recurring dispatcher
/// job are registered only when <c>Outbox:RelayMode=Hangfire</c> and <c>Outbox:Enabled</c> is on.
/// </summary>
public sealed class OutboxHangfireTests
{
    private static IConfiguration Config(params (string Key, string? Value)[] values)
        => new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value)))
            .Build();

    [Theory]
    [InlineData(null, "HostedService")]
    [InlineData("", "HostedService")]
    [InlineData("hostedservice", "HostedService")]
    [InlineData("Hangfire", "Hangfire")]
    [InlineData(" hangfire ", "Hangfire")]
    public void Relay_mode_defaults_to_hosted_service_and_parses_hangfire(string? configured, string expected)
    {
        var configuration = Config(("Outbox:RelayMode", configured));

        Assert.Equal(expected, OutboxRelayConfiguration.ReadMode(configuration));
    }

    [Fact]
    public void Invalid_relay_mode_fails_fast()
    {
        var configuration = Config(("Outbox:RelayMode", "Quartz"));

        var error = Assert.Throws<InvalidOperationException>(() => OutboxRelayConfiguration.ReadMode(configuration));
        Assert.Contains("Quartz", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Relay_is_enabled_by_default_and_only_explicit_false_disables_it()
    {
        Assert.True(OutboxRelayConfiguration.IsEnabled(Config()));
        Assert.True(OutboxRelayConfiguration.IsEnabled(Config(("Outbox:Enabled", "true"))));
        Assert.False(OutboxRelayConfiguration.IsEnabled(Config(("Outbox:Enabled", "false"))));
    }

    [Fact]
    public void Hangfire_options_use_safe_defaults()
    {
        var options = OutboxHangfireOptions.FromConfiguration(Config());

        Assert.Equal("* * * * *", options.Cron);
        Assert.Equal("outbox", options.QueueName);
        Assert.Equal("hangfire", options.SchemaName);
        Assert.Equal(1, options.WorkerCount);
        Assert.Equal(100, options.MaxBatchesPerPass);
    }

    [Fact]
    public void Hangfire_options_normalize_and_clamp_values()
    {
        var options = OutboxHangfireOptions.FromConfiguration(Config(
            ("Outbox:Hangfire:Cron", " */2 * * * * "),
            ("Outbox:Hangfire:QueueName", " OUTBOX_High "),
            ("Outbox:Hangfire:SchemaName", " hangfire_test "),
            ("Outbox:Hangfire:WorkerCount", "0"),
            ("Outbox:Hangfire:MaxBatchesPerPass", "5000")));

        Assert.Equal("*/2 * * * *", options.Cron);
        Assert.Equal("outbox_high", options.QueueName);
        Assert.Equal("hangfire_test", options.SchemaName);
        Assert.Equal(1, options.WorkerCount);
        Assert.Equal(1000, options.MaxBatchesPerPass);
    }

    [Theory]
    [InlineData("Outbox:Hangfire:QueueName", "outbox;drop table")]
    [InlineData("Outbox:Hangfire:QueueName", "Outbox Queue")]
    [InlineData("Outbox:Hangfire:SchemaName", "bad-schema")]
    [InlineData("Outbox:Hangfire:SchemaName", "1schema")]
    public void Hangfire_options_reject_unsafe_identifiers(string key, string value)
    {
        var configuration = Config((key, value));

        Assert.Throws<InvalidOperationException>(() => OutboxHangfireOptions.FromConfiguration(configuration));
    }

    [Fact]
    public void Default_mode_registers_the_hosted_timer_not_hangfire()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDurableMessaging<CatalogDbContext>(Config());

        using var provider = services.BuildServiceProvider();

        Assert.Contains(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationType == typeof(OutboxRelayHostedService));
        Assert.DoesNotContain(services, d => d.ServiceType == typeof(IGlobalConfiguration));
        Assert.DoesNotContain(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationType == typeof(OutboxHangfireJobRegistrar));
        Assert.DoesNotContain(HealthChecks(provider), r => r.Name == "hangfire");
        Assert.Contains(HealthChecks(provider), r => r.Name == "outbox" && r.Tags.Contains("ready"));
    }

    [Fact]
    public void Hangfire_mode_registers_one_storage_one_queue_and_one_recurring_registrar()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDurableMessaging<CatalogDbContext>(Config(
            ("Outbox:RelayMode", "Hangfire"),
            ("Outbox:Hangfire:QueueName", "outbox")));

        using var provider = services.BuildServiceProvider();

        Assert.Contains(services, d => d.ServiceType == typeof(IGlobalConfiguration));
        Assert.Contains(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationType == typeof(OutboxHangfireJobRegistrar));
        // AddHangfireServer registers its BackgroundJobServerHostedService through a factory.
        Assert.Single(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationFactory is not null);
        Assert.DoesNotContain(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationType == typeof(OutboxRelayHostedService));

        var options = provider.GetRequiredService<OutboxHangfireOptions>();
        Assert.Equal("outbox", options.QueueName);
        Assert.Equal(1, options.WorkerCount);

        var hangfire = Assert.Single(HealthChecks(provider), r => r.Name == "hangfire");
        Assert.Contains("ready", hangfire.Tags);
        Assert.Contains("outbox", HealthChecks(provider).Select(r => r.Name));
    }

    [Fact]
    public void Disabled_outbox_registers_neither_relay_nor_hangfire()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDurableMessaging<CatalogDbContext>(Config(
            ("Outbox:RelayMode", "Hangfire"),
            ("Outbox:Enabled", "false")));

        using var provider = services.BuildServiceProvider();

        Assert.DoesNotContain(services, d => d.ServiceType == typeof(IGlobalConfiguration));
        Assert.DoesNotContain(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationType == typeof(OutboxRelayHostedService));
        Assert.DoesNotContain(services, d =>
            d.ServiceType == typeof(IHostedService)
            && d.ImplementationType == typeof(OutboxHangfireJobRegistrar));
        Assert.DoesNotContain(HealthChecks(provider), r => r.Name == "hangfire");
        Assert.Contains(HealthChecks(provider), r => r.Name == "outbox");
    }

    [Fact]
    public async Task Recurring_registrar_schedules_only_the_single_dispatcher_on_the_outbox_queue()
    {
        var manager = new RecordingRecurringJobManager();
        var registrar = new OutboxHangfireJobRegistrar(
            manager,
            new OutboxHangfireOptions { Cron = "*/2 * * * *", QueueName = "outbox" },
            NullLogger<OutboxHangfireJobRegistrar>.Instance);

        await registrar.StartAsync(CancellationToken.None);

        var registration = Assert.Single(manager.Registrations);
        Assert.Equal(OutboxHangfireJob.RecurringJobId, registration.RecurringJobId);
        Assert.Equal("*/2 * * * *", registration.Cron);
        Assert.Equal("outbox", registration.Queue);
#pragma warning disable CS0618
        // Kept in sync for Hangfire.PostgreSql 1.21.1's persisted recurring-job Queue field.
        Assert.Equal("outbox", registration.Options.QueueName);
#pragma warning restore CS0618
        Assert.Equal(TimeZoneInfo.Utc, registration.Options.TimeZone);
        Assert.Equal(typeof(OutboxHangfireJob), registration.Job.Type);
        Assert.Equal(nameof(OutboxHangfireJob.ExecuteAsync), registration.Job.Method.Name);
    }

    [Fact]
    public async Task Hangfire_dispatcher_drains_outbox_through_the_shared_runner()
    {
        var source = new FakeSource();
        var handler = new RecordingHandler("BrandPublished");
        source.Rows.AddRange(
        [
            new OutboxRelayItem(Guid.NewGuid(), "Catalog", "BrandPublished", "{}", DateTimeOffset.UtcNow, 0, null, null),
            new OutboxRelayItem(Guid.NewGuid(), "Catalog", "BrandPublished", "{}", DateTimeOffset.UtcNow, 0, null, null),
        ]);

        await using var provider = BuildRunnerProvider(source, handler, batchSize: 50);
        var job = new OutboxHangfireJob(
            provider.GetRequiredService<OutboxRelayRunner>(),
            new OutboxHangfireOptions(),
            Config(("Outbox:Enabled", "true")),
            NullLogger<OutboxHangfireJob>.Instance);

        await job.ExecuteAsync();

        Assert.Equal(2, source.Processed.Count);
        Assert.Equal(2, handler.Seen.Count);
        Assert.Empty(source.Failed);
    }

    [Fact]
    public async Task Hangfire_dispatcher_is_a_noop_when_outbox_is_disabled()
    {
        var source = new FakeSource();
        source.Rows.Add(new OutboxRelayItem(Guid.NewGuid(), "Catalog", "BrandPublished", "{}", DateTimeOffset.UtcNow, 0, null, null));

        await using var provider = BuildRunnerProvider(source, new RecordingHandler("BrandPublished"), batchSize: 50);
        var job = new OutboxHangfireJob(
            provider.GetRequiredService<OutboxRelayRunner>(),
            new OutboxHangfireOptions(),
            Config(("Outbox:Enabled", "false")),
            NullLogger<OutboxHangfireJob>.Instance);

        await job.ExecuteAsync();

        Assert.Equal(0, source.ClaimCalls);
        Assert.Empty(source.Processed);
    }

    [Fact]
    public async Task Runner_bounds_one_pass_to_the_requested_batch_count()
    {
        var source = new FakeSource(alwaysReturnFullBatch: true, batchSize: 2);
        await using var provider = BuildRunnerProvider(source, new RecordingHandler("BrandPublished"), batchSize: 2);

        var claimed = await provider.GetRequiredService<OutboxRelayRunner>().DrainAsync(maxBatches: 3);

        Assert.Equal(6, claimed);
        Assert.Equal(3, source.ClaimCalls);
        Assert.Equal(6, source.Processed.Count);
    }

    private static ICollection<HealthCheckRegistration> HealthChecks(ServiceProvider provider)
        => provider.GetRequiredService<IOptions<HealthCheckServiceOptions>>().Value.Registrations;

    private static ServiceProvider BuildRunnerProvider(
        FakeSource source,
        RecordingHandler handler,
        int batchSize)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IClock>(new FakeClock());
        services.AddSingleton(new OutboxProcessorOptions { BatchSize = batchSize });
        services.AddSingleton<IOutboxRelaySource>(source);
        services.AddSingleton<IOutboxHandler>(handler);
        services.AddScoped<IOutboxDispatcher, OutboxDispatcher>();
        services.AddSingleton<OutboxRelayRunner>();
        return services.BuildServiceProvider();
    }

    private sealed class FakeSource(bool alwaysReturnFullBatch = false, int batchSize = 50) : IOutboxRelaySource
    {
        public List<OutboxRelayItem> Rows { get; } = [];
        public List<Guid> Processed { get; } = [];
        public List<Guid> Failed { get; } = [];
        public int ClaimCalls { get; private set; }

        public Task<IReadOnlyList<OutboxRelayItem>> ClaimBatchAsync(
            int requestedBatchSize,
            DateTimeOffset now,
            CancellationToken cancellationToken = default)
        {
            ClaimCalls++;
            if (alwaysReturnFullBatch)
            {
                var generated = Enumerable.Range(0, Math.Min(requestedBatchSize, batchSize))
                    .Select(_ => new OutboxRelayItem(Guid.NewGuid(), "Catalog", "BrandPublished", "{}", now, 0, null, null))
                    .ToList();
                return Task.FromResult<IReadOnlyList<OutboxRelayItem>>(generated);
            }

            var batch = Rows.Take(requestedBatchSize).ToList();
            Rows.RemoveAll(batch.Contains);
            return Task.FromResult<IReadOnlyList<OutboxRelayItem>>(batch);
        }

        public Task MarkProcessedAsync(Guid id, DateTimeOffset processedAt, CancellationToken cancellationToken = default)
        {
            Processed.Add(id);
            return Task.CompletedTask;
        }

        public Task MarkFailedAsync(
            Guid id,
            string error,
            int attempts,
            DateTimeOffset nextAttemptAt,
            bool deadLetter,
            CancellationToken cancellationToken = default)
        {
            Failed.Add(id);
            return Task.CompletedTask;
        }
    }

    private sealed class RecordingHandler(string messageType) : IOutboxHandler
    {
        public string MessageType => messageType;
        public List<OutboxRelayItem> Seen { get; } = [];

        public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
        {
            Seen.Add(message);
            return Task.CompletedTask;
        }
    }

    private sealed class RecordingRecurringJobManager : IRecurringJobManager
    {
        public List<(string RecurringJobId, Job Job, string Cron, RecurringJobOptions Options, string? Queue)> Registrations { get; } = [];

        public void AddOrUpdate(string recurringJobId, Job job, string cronExpression, RecurringJobOptions options)
        {
            Registrations.Add((recurringJobId, job, cronExpression, options, job.Queue));
        }

        public void Trigger(string recurringJobId)
        {
        }

        public void RemoveIfExists(string recurringJobId)
        {
        }
    }
}
