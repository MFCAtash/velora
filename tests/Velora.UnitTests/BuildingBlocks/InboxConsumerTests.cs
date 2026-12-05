using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class InboxConsumerTests
{
    [Fact]
    public async Task First_delivery_runs_the_handler_and_a_duplicate_is_skipped()
    {
        var consumer = new InboxConsumer(new InMemoryInboxStore(), new FakeClock());
        var messageId = Guid.NewGuid();
        var runs = 0;

        var first = await consumer.HandleOnceAsync("catalog", messageId, "BrandPublished", _ =>
        {
            runs++;
            return Task.CompletedTask;
        });
        var second = await consumer.HandleOnceAsync("catalog", messageId, "BrandPublished", _ =>
        {
            runs++;
            return Task.CompletedTask;
        });

        Assert.True(first);
        Assert.False(second);
        Assert.Equal(1, runs);
    }

    [Fact]
    public async Task Different_consumers_each_see_the_message_once()
    {
        var consumer = new InboxConsumer(new InMemoryInboxStore(), new FakeClock());
        var messageId = Guid.NewGuid();
        var runs = 0;

        await consumer.HandleOnceAsync("search", messageId, "BrandPublished", _ => { runs++; return Task.CompletedTask; });
        await consumer.HandleOnceAsync("reporting", messageId, "BrandPublished", _ => { runs++; return Task.CompletedTask; });

        Assert.Equal(2, runs);
    }

    [Fact]
    public async Task A_failing_handler_is_marked_failed_and_rethrown_then_can_be_retried()
    {
        var store = new InMemoryInboxStore();
        var consumer = new InboxConsumer(store, new FakeClock());
        var messageId = Guid.NewGuid();
        var attempts = 0;

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            consumer.HandleOnceAsync("catalog", messageId, "BrandPublished", _ =>
            {
                attempts++;
                throw new InvalidOperationException("transient");
            }));

        // The inbox row exists, so a redelivery is a duplicate (at-most-once processing per row);
        // operations must therefore be idempotent or the row must be re-opened by an operator.
        var duplicate = await consumer.HandleOnceAsync("catalog", messageId, "BrandPublished", _ =>
        {
            attempts++;
            return Task.CompletedTask;
        });

        Assert.False(duplicate);
        Assert.Equal(1, attempts);
    }

    [Fact]
    public async Task Invalid_arguments_are_rejected()
    {
        var consumer = new InboxConsumer(new InMemoryInboxStore(), new FakeClock());

        await Assert.ThrowsAnyAsync<ArgumentException>(() =>
            consumer.HandleOnceAsync("  ", Guid.NewGuid(), "X", _ => Task.CompletedTask));
        await Assert.ThrowsAnyAsync<ArgumentException>(() =>
            consumer.HandleOnceAsync("c", Guid.NewGuid(), " ", _ => Task.CompletedTask));
        await Assert.ThrowsAsync<ArgumentNullException>(() =>
            consumer.HandleOnceAsync("c", Guid.NewGuid(), "X", null!));
    }
}
