using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class OutboxOperationsTests
{
    private static IConfiguration Config(params (string Key, string? Value)[] values) =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value)))
            .Build();

    private static OutboxRelayItem Message(string type, int attempts = 0) =>
        new(Guid.NewGuid(), "Catalog", type, "{}", DateTimeOffset.UtcNow, attempts, null, null);

    private sealed class RecordingSource(params OutboxRelayItem[] batch) : IOutboxRelaySource
    {
        public List<Guid> Processed { get; } = [];
        public List<(Guid Id, int Attempts, bool DeadLetter)> Failed { get; } = [];

        public Task<IReadOnlyList<OutboxRelayItem>> ClaimBatchAsync(int batchSize, DateTimeOffset now, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<OutboxRelayItem>>(batch.Take(batchSize).ToList());

        public Task MarkProcessedAsync(Guid id, DateTimeOffset processedAt, CancellationToken cancellationToken = default)
        {
            Processed.Add(id);
            return Task.CompletedTask;
        }

        public Task MarkFailedAsync(Guid id, string error, int attempts, DateTimeOffset nextAttemptAt, bool deadLetter, CancellationToken cancellationToken = default)
        {
            Failed.Add((id, attempts, deadLetter));
            return Task.CompletedTask;
        }
    }

    private sealed class NoopDispatcher : IOutboxDispatcher
    {
        public int Dispatched { get; private set; }

        public Task DispatchAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
        {
            Dispatched++;
            return Task.CompletedTask;
        }
    }

    [Fact]
    public void Failure_injector_is_disabled_by_default()
    {
        var injector = new ConfigurableOutboxFailureInjector(Config());

        Assert.False(injector.ShouldFail(Message("Catalog.BrandPublished")));
        Assert.False(ConfigurableOutboxFailureInjector.IsEnabled(Config()));
    }

    [Fact]
    public void Failure_injector_respects_type_and_attempt_threshold()
    {
        var config = Config(
            ("Outbox:FailureInjection:Enabled", "true"),
            ("Outbox:FailureInjection:MessageType", "Catalog.BrandPublished"),
            ("Outbox:FailureInjection:FailUntilAttempt", "2"));
        var injector = new ConfigurableOutboxFailureInjector(config);

        Assert.True(injector.ShouldFail(Message("Catalog.BrandPublished", attempts: 0)));
        Assert.True(injector.ShouldFail(Message("Catalog.BrandPublished", attempts: 1)));
        Assert.False(injector.ShouldFail(Message("Catalog.BrandPublished", attempts: 2)));
        Assert.False(injector.ShouldFail(Message("Catalog.OtherEvent", attempts: 0)));
        Assert.True(ConfigurableOutboxFailureInjector.IsEnabled(config));
    }

    [Fact]
    public void Production_guard_rejects_enabled_failure_injection()
    {
        var config = Config(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
            ("Cors:AllowedOrigins:0", "https://velora.example"),
            ("HostAllowlist:AllowedHosts", "velora.example"),
            ("Otel:Enabled", "false"),
            ("Email:Smtp:Host", "smtp.example.com"),
            ("Email:Smtp:Port", "587"),
            ("Email:FromAddress", "no-reply@velora.example"),
            ("Email:PublicBaseUrl", "https://velora.example"),
            ("DataProtection:KeysPath", "/var/velora/dp-keys"),
            ("DataProtection:ApplicationName", "Velora"),
            ("Media:Provider", "S3"),
            ("Media:S3:Bucket", "bucket"),
            ("Media:S3:PublicBaseUrl", "https://cdn.velora.example"),
            ("Cart:Provider", "Redis"),
            ("Cart:Redis:ConnectionString", "redis.example:6379,ssl=true"),
            ("Outbox:FailureInjection:Enabled", "true"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("Outbox:FailureInjection:Enabled", StringComparison.Ordinal));
    }

    [Fact]
    public void Retention_options_fall_back_to_safe_defaults()
    {
        var options = OutboxRetentionHostedService.ReadOptions(Config().GetSection("Outbox:Retention"));

        Assert.True(options.Enabled);
        Assert.Equal(30, options.ProcessedRetentionDays);
        Assert.Equal(90, options.DeadLetterRetentionDays);
        Assert.Equal(500, options.BatchSize);
        Assert.Equal(TimeSpan.FromHours(1), options.Interval);
    }

    [Fact]
    public void Retention_options_clamp_and_parse_configured_values()
    {
        var config = Config(
            ("Outbox:Retention:Enabled", "false"),
            ("Outbox:Retention:ProcessedRetentionDays", "-1"),
            ("Outbox:Retention:DeadLetterRetentionDays", "7"),
            ("Outbox:Retention:BatchSize", "999999"),
            ("Outbox:Retention:Interval", "00:15:00"));

        var options = OutboxRetentionHostedService.ReadOptions(config.GetSection("Outbox:Retention"));

        Assert.False(options.Enabled);
        Assert.Equal(30, options.ProcessedRetentionDays);
        Assert.Equal(7, options.DeadLetterRetentionDays);
        Assert.Equal(5000, options.BatchSize);
        Assert.Equal(TimeSpan.FromMinutes(15), options.Interval);
    }

    [Fact]
    public async Task Processor_injected_failure_retries_then_dead_letters()
    {
        var id = Guid.NewGuid();
        var source = new RecordingSource(new OutboxRelayItem(id, "Catalog", "X", "{}", DateTimeOffset.UtcNow, 0, null, null));
        var dispatcher = new NoopDispatcher();
        var injector = new ConfigurableOutboxFailureInjector(Config(
            ("Outbox:FailureInjection:Enabled", "true"),
            ("Outbox:FailureInjection:FailUntilAttempt", "1")));
        var processor = new OutboxProcessor(
            source,
            dispatcher,
            new FakeClock(),
            NullLogger<OutboxProcessor>.Instance,
            new OutboxProcessorOptions { MaxAttempts = 1 },
            injector);

        var result = await processor.ProcessBatchAsync();

        Assert.Equal(0, dispatcher.Dispatched);
        Assert.Equal(1, result.DeadLettered);
        Assert.True(source.Failed.Single().DeadLetter);
    }

    [Fact]
    public async Task Processor_injected_single_failure_then_succeeds_on_second_attempt()
    {
        var id = Guid.NewGuid();
        var first = new RecordingSource(new OutboxRelayItem(id, "Catalog", "X", "{}", DateTimeOffset.UtcNow, 0, null, null));
        var second = new RecordingSource(new OutboxRelayItem(id, "Catalog", "X", "{}", DateTimeOffset.UtcNow, 1, null, null));
        var dispatcher = new NoopDispatcher();
        var injector = new ConfigurableOutboxFailureInjector(Config(
            ("Outbox:FailureInjection:Enabled", "true"),
            ("Outbox:FailureInjection:FailUntilAttempt", "1")));
        var options = new OutboxProcessorOptions { MaxAttempts = 3 };

        var firstResult = await new OutboxProcessor(first, dispatcher, new FakeClock(), NullLogger<OutboxProcessor>.Instance, options, injector)
            .ProcessBatchAsync();
        var secondResult = await new OutboxProcessor(second, dispatcher, new FakeClock(), NullLogger<OutboxProcessor>.Instance, options, injector)
            .ProcessBatchAsync();

        Assert.Equal(1, firstResult.Failed);
        Assert.False(first.Failed.Single().DeadLetter);
        Assert.Equal(1, secondResult.Processed);
        Assert.Equal(1, dispatcher.Dispatched);
        Assert.Single(second.Processed);
    }
}
