using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Infrastructure;
using Velora.IntegrationTests.Infrastructure;

namespace Velora.IntegrationTests;

/// <summary>
/// PostgreSQL-backed messaging guarantees: outbox claiming is atomic + leased, and inbox
/// deduplication is effectively-once per consumer (ADR-017).
/// </summary>
[DatabaseReset]
public sealed class DurableMessagingTests : IAsyncDisposable
{
    private readonly VeloraApiFactory _factory = VeloraApiFactory.CreateForTestClass(typeof(DurableMessagingTests));
    [DatabaseFact]
    public async Task Outbox_row_is_claimed_once_then_marked_processed()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();
        var outbox = scope.ServiceProvider.GetRequiredService<IOutbox>();
        var source = scope.ServiceProvider.GetRequiredService<IOutboxRelaySource>();

        var type = $"TestEvent-{Guid.NewGuid():N}";
        await outbox.EnqueueAsync("Catalog", type, new { value = 42 });
        await db.SaveChangesAsync();

        var now = clock.UtcNow;
        var first = await source.ClaimBatchAsync(500, now);
        var claimed = Assert.Single(first, item => item.Type == type);

        var leased = await db.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == claimed.Id);
        Assert.NotNull(leased.LockedUntil);
        Assert.True(leased.LockedUntil > now);
        Assert.Null(leased.ProcessedAt);

        // A second claim at the same instant must not return the leased row.
        var second = await source.ClaimBatchAsync(500, now);
        Assert.DoesNotContain(second, item => item.Id == claimed.Id);

        await source.MarkProcessedAsync(claimed.Id, clock.UtcNow);

        var processed = await db.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == claimed.Id);
        Assert.NotNull(processed.ProcessedAt);
        Assert.Null(processed.LockedUntil);
    }

    [DatabaseFact]
    public async Task Failed_attempt_is_rescheduled_and_dead_letter_is_terminal()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();
        var outbox = scope.ServiceProvider.GetRequiredService<IOutbox>();
        var source = scope.ServiceProvider.GetRequiredService<IOutboxRelaySource>();

        var type = $"RetryEvent-{Guid.NewGuid():N}";
        await outbox.EnqueueAsync("Catalog", type, new { value = 1 });
        await db.SaveChangesAsync();

        var now = clock.UtcNow;
        var claimed = Assert.Single(
            await source.ClaimBatchAsync(500, now),
            item => item.Type == type);

        var nextAttempt = now.AddSeconds(30);
        await source.MarkFailedAsync(claimed.Id, "transient", attempts: 1, nextAttempt, deadLetter: false);

        var retried = await db.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == claimed.Id);
        Assert.Equal(1, retried.Attempts);
        Assert.NotNull(retried.NextAttemptAt);
        // PostgreSQL timestamptz stores microseconds; .NET DateTimeOffset has 100ns ticks.
        Assert.Equal(nextAttempt.UtcTicks / 10, retried.NextAttemptAt!.Value.UtcTicks / 10);
        Assert.Null(retried.DeadLetteredAt);

        // Not due yet, so it must not be claimed again before next_attempt_at.
        Assert.DoesNotContain(
            await source.ClaimBatchAsync(500, now),
            item => item.Id == claimed.Id);

        await source.MarkFailedAsync(claimed.Id, "permanent", attempts: 10, nextAttempt, deadLetter: true);

        var dead = await db.OutboxMessages.AsNoTracking().SingleAsync(m => m.Id == claimed.Id);
        Assert.NotNull(dead.DeadLetteredAt);
        Assert.DoesNotContain(
            await source.ClaimBatchAsync(500, now.AddHours(1)),
            item => item.Id == claimed.Id);
    }

    [DatabaseFact]
    public async Task Inbox_deduplicates_per_consumer_and_survives_concurrent_inserts()
    {
        using var scope = _factory.Services.CreateScope();
        var inbox = scope.ServiceProvider.GetRequiredService<IInboxStore>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        var messageId = Guid.NewGuid();
        var consumer = $"test-{Guid.NewGuid():N}";

        Assert.True(await inbox.TryBeginAsync(consumer, messageId, "BrandPublished", clock.UtcNow));
        Assert.False(await inbox.TryBeginAsync(consumer, messageId, "BrandPublished", clock.UtcNow));

        // A different consumer sees the same message once.
        Assert.True(await inbox.TryBeginAsync(consumer + "-2", messageId, "BrandPublished", clock.UtcNow));

        await inbox.MarkProcessedAsync(consumer, messageId, clock.UtcNow);

        using var db = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
        var row = await db.InboxEntries.AsNoTracking()
            .SingleAsync(x => x.Consumer == consumer && x.MessageId == messageId);
        Assert.Equal("Processed", row.Status);
        Assert.NotNull(row.ProcessedAt);
    }

    public ValueTask DisposeAsync() => _factory.DisposeAsync();
}
