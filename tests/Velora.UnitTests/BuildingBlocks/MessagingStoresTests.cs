using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class MessagingStoresTests
{
    [Fact]
    public async Task Inbox_dedupes_per_consumer()
    {
        var inbox = new InMemoryInboxStore();
        var id = Guid.NewGuid();

        Assert.True(await inbox.TryBeginAsync("consumer-a", id, "Evt", DateTimeOffset.UtcNow));
        Assert.False(await inbox.TryBeginAsync("consumer-a", id, "Evt", DateTimeOffset.UtcNow));
        Assert.True(await inbox.TryBeginAsync("consumer-b", id, "Evt", DateTimeOffset.UtcNow)); // per consumer
    }

    [Fact]
    public async Task Idempotency_reserves_key_once_and_reports_a_second_as_in_flight()
    {
        var store = new InMemoryIdempotencyStore(new FakeClock());
        var first = await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));
        var second = await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));

        Assert.Equal(IdempotencyOutcome.Started, first.Outcome);
        Assert.Equal(IdempotencyOutcome.InProgress, second.Outcome);
    }

    [Fact]
    public async Task Idempotency_completed_key_replays_the_stored_response()
    {
        var store = new InMemoryIdempotencyStore(new FakeClock());
        await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));
        await store.CompleteAsync("k", 201, "{\"id\":1}", "application/json");

        var replay = await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));

        Assert.Equal(IdempotencyOutcome.Replay, replay.Outcome);
        Assert.Equal(201, replay.StatusCode);
        Assert.Equal("{\"id\":1}", replay.Body);
        Assert.Equal("application/json", replay.ContentType);
    }

    [Fact]
    public async Task Idempotency_same_key_with_a_different_body_conflicts()
    {
        var store = new InMemoryIdempotencyStore(new FakeClock());
        await store.TryReserveAsync("k", "hash-a", TimeSpan.FromMinutes(5));

        var conflict = await store.TryReserveAsync("k", "hash-b", TimeSpan.FromMinutes(5));

        Assert.Equal(IdempotencyOutcome.Conflict, conflict.Outcome);
    }

    [Fact]
    public async Task Idempotency_release_allows_a_retry_but_never_forgets_a_completed_response()
    {
        var store = new InMemoryIdempotencyStore(new FakeClock());

        await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));
        await store.ReleaseAsync("k");
        Assert.Equal(
            IdempotencyOutcome.Started,
            (await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5))).Outcome);

        await store.CompleteAsync("k", 200, "{}", "application/json");
        await store.ReleaseAsync("k"); // a completed response must survive a release
        Assert.Equal(
            IdempotencyOutcome.Replay,
            (await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5))).Outcome);
    }

    [Fact]
    public void Cursor_round_trips()
    {
        var encoded = global::Velora.BuildingBlocks.Application.Cursor.Encode(new { id = "x", at = "2026-01-01" });
        var decoded = global::Velora.BuildingBlocks.Application.Cursor.Decode<Dictionary<string, string>>(encoded);
        Assert.Equal("x", decoded!["id"]);
        Assert.Throws<DomainException>(() => global::Velora.BuildingBlocks.Application.Cursor.Decode<Dictionary<string, string>>("not-a-cursor!!!"));
    }
}

