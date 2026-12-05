using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.BuildingBlocks.Infrastructure.HealthChecks;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

/// <summary>
/// The readiness gate for the outbox relay. Thresholds are the operational contract used by
/// alerting, so their boundaries are pinned here (the in-memory provider evaluates the predicates
/// through the real mapping, which mirrors the relational one for these filters).
/// </summary>
public sealed class OutboxHealthCheckTests : IAsyncLifetime, IDisposable
{
    private static readonly DateTimeOffset Now = new(2026, 12, 5, 12, 0, 0, TimeSpan.Zero);

    private InMemoryDbContext _db = null!;
    private readonly FakeClock _clock = new(Now);

    public OutboxHealthCheckTests()
    {
        var options = new DbContextOptionsBuilder<InMemoryDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;

        _db = new InMemoryDbContext(options);
    }

    public async Task InitializeAsync()
    {
        await _db.Database.EnsureCreatedAsync();
    }

    public async Task DisposeAsync()
    {
        await _db.DisposeAsync();
    }

    // xUnit's IAsyncLifetime is not recognized by CA1001, so expose the synchronous counterpart.
    public void Dispose()
    {
        _db.Dispose();
    }

    [Fact]
    public async Task Empty_outbox_is_healthy()
    {
        var result = await Check().CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Healthy, result.Status);
        Assert.Equal(0, Assert.IsType<int>(result.Data["pending"]));
        Assert.Equal(0, Assert.IsType<int>(result.Data["deadLetters"]));
    }

    [Fact]
    public async Task Fresh_pending_message_is_healthy()
    {
        await AddPendingAsync(TimeSpan.FromSeconds(5));

        var result = await Check().CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Healthy, result.Status);
        Assert.Equal(1, Assert.IsType<int>(result.Data["pending"]));
        Assert.Equal(5, Assert.IsType<int>(result.Data["oldestSeconds"]));
    }

    [Fact]
    public async Task Backlog_past_the_degraded_threshold_is_degraded()
    {
        await AddPendingAsync(TimeSpan.FromSeconds(90));

        var result = await Check().CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Degraded, result.Status);
        Assert.Equal(90, Assert.IsType<int>(result.Data["oldestSeconds"]));
    }

    [Fact]
    public async Task Backlog_past_the_unhealthy_threshold_fails_readiness()
    {
        await AddPendingAsync(TimeSpan.FromSeconds(601));

        var result = await Check().CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Unhealthy, result.Status);
    }

    [Fact]
    public async Task Dead_letters_fail_readiness_even_when_the_backlog_is_empty()
    {
        _db.OutboxMessages.Add(new OutboxMessage
        {
            Module = "Catalog",
            Type = "BrandPublished",
            OccurredAt = Now.AddHours(-1),
            DeadLetteredAt = Now.AddMinutes(-1),
            Attempts = 10,
            LastError = "permanent"
        });
        await _db.SaveChangesAsync();

        var result = await Check().CheckHealthAsync(new HealthCheckContext());

        Assert.Equal(HealthStatus.Unhealthy, result.Status);
        Assert.Equal(1, Assert.IsType<int>(result.Data["deadLetters"]));
        Assert.Equal(0, Assert.IsType<int>(result.Data["pending"]));
    }

    private OutboxHealthCheck<InMemoryDbContext> Check(OutboxHealthOptions? options = null)
        => new(_db, _clock, options ?? new OutboxHealthOptions());

    private async Task AddPendingAsync(TimeSpan age)
    {
        _db.OutboxMessages.Add(new OutboxMessage
        {
            Module = "Catalog",
            Type = "BrandPublished",
            OccurredAt = Now - age
        });
        await _db.SaveChangesAsync();
    }

    private sealed class InMemoryDbContext(DbContextOptions<InMemoryDbContext> options)
        : DbContext(options), IOutboxDbContext
    {
        public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
            => modelBuilder.ApplySharedInfrastructure();
    }
}
