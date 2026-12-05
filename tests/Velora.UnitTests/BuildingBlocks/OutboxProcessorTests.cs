using Microsoft.Extensions.Logging.Abstractions;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class OutboxProcessorTests
{
    private sealed class FakeSource : IOutboxRelaySource
    {
        public List<OutboxRelayItem> Batch { get; } = [];
        public List<Guid> Processed { get; } = [];
        public List<(Guid Id, int Attempts, bool DeadLetter)> Failed { get; } = [];

        public Task<IReadOnlyList<OutboxRelayItem>> ClaimBatchAsync(int batchSize, DateTimeOffset now, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<OutboxRelayItem>>(Batch.Take(batchSize).ToList());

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

    private sealed class CaptureHandler(string type) : IOutboxHandler
    {
        public string MessageType => type;
        public List<OutboxRelayItem> Seen { get; } = [];
        public bool Throw { get; set; }

        public Task HandleAsync(OutboxRelayItem message, CancellationToken cancellationToken = default)
        {
            Seen.Add(message);
            if (Throw) throw new InvalidOperationException("boom");
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task Dispatches_and_marks_processed()
    {
        var source = new FakeSource();
        var handler = new CaptureHandler("BrandPublished");
        source.Batch.Add(new OutboxRelayItem(Guid.NewGuid(), "Catalog", "BrandPublished", "{}", DateTimeOffset.UtcNow, 0, null, null));

        var dispatcher = new OutboxDispatcher([handler], NullLogger<OutboxDispatcher>.Instance);
        var processor = new OutboxProcessor(source, dispatcher, new FakeClock(), NullLogger<OutboxProcessor>.Instance, new OutboxProcessorOptions());

        var result = await processor.ProcessBatchAsync();

        Assert.Equal(1, result.Claimed);
        Assert.Equal(1, result.Processed);
        Assert.Equal(0, result.Failed);
        Assert.Single(handler.Seen);
        Assert.Single(source.Processed);
    }

    [Fact]
    public async Task Retries_with_backoff_then_dead_letters()
    {
        var source = new FakeSource();
        var handler = new CaptureHandler("X") { Throw = true };
        var id = Guid.NewGuid();
        source.Batch.Add(new OutboxRelayItem(id, "M", "X", "{}", DateTimeOffset.UtcNow, 0, null, null));

        var dispatcher = new OutboxDispatcher([handler], NullLogger<OutboxDispatcher>.Instance);
        var options = new OutboxProcessorOptions { MaxAttempts = 1 };
        var processor = new OutboxProcessor(source, dispatcher, new FakeClock(), NullLogger<OutboxProcessor>.Instance, options);

        var result = await processor.ProcessBatchAsync();

        Assert.Equal(1, result.Failed);
        Assert.Equal(1, result.DeadLettered);
        Assert.Empty(source.Processed);
        Assert.Single(source.Failed);
        Assert.True(source.Failed[0].DeadLetter);
    }

    [Fact]
    public void Backoff_is_exponential_and_capped()
    {
        var options = new OutboxProcessorOptions { BaseRetryDelay = TimeSpan.FromSeconds(1), MaxRetryDelay = TimeSpan.FromSeconds(10) };
        Assert.Equal(TimeSpan.FromSeconds(1), OutboxProcessor.Backoff(1, options));
        Assert.Equal(TimeSpan.FromSeconds(2), OutboxProcessor.Backoff(2, options));
        Assert.Equal(TimeSpan.FromSeconds(4), OutboxProcessor.Backoff(3, options));
        Assert.Equal(TimeSpan.FromSeconds(10), OutboxProcessor.Backoff(9, options));
    }

    [Fact]
    public async Task Unknown_type_is_marked_processed()
    {
        var source = new FakeSource();
        source.Batch.Add(new OutboxRelayItem(Guid.NewGuid(), "M", "NoHandler", "{}", DateTimeOffset.UtcNow, 0, null, null));
        var dispatcher = new OutboxDispatcher([], NullLogger<OutboxDispatcher>.Instance);
        var processor = new OutboxProcessor(source, dispatcher, new FakeClock(), NullLogger<OutboxProcessor>.Instance, new OutboxProcessorOptions());

        var result = await processor.ProcessBatchAsync();

        Assert.Equal(1, result.Processed);
        Assert.Empty(source.Failed);
    }
}
