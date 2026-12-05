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
    public async Task Idempotency_reserves_key_once()
    {
        var store = new InMemoryIdempotencyStore(new FakeClock());
        var first = await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));
        var second = await store.TryReserveAsync("k", "hash", TimeSpan.FromMinutes(5));

        Assert.True(first);
        Assert.False(second);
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

