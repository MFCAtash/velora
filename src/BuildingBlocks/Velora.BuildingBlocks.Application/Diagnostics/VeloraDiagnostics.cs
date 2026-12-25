using System.Diagnostics;
using System.Diagnostics.Metrics;

namespace Velora.BuildingBlocks.Application;

/// <summary>
/// OpenTelemetry entry points for VELORA (no SDK dependency; the host wires exporters).
/// Metric names are low-cardinality and carry no PII.
/// </summary>
public static class VeloraDiagnostics
{
    public const string Name = "Velora";

    public static readonly ActivitySource ActivitySource = new(Name, "1.0.0");

    public static readonly Meter Meter = new(Name, "1.0.0");

    private static int cartRedisFallbackActive;

    // No unit on purpose: the Prometheus exporter appends a unit suffix when one is present,
    // and the alert expression uses the exact name velora_cart_redis_fallback_active.
    public static readonly ObservableGauge<int> CartRedisFallbackActive = Meter.CreateObservableGauge(
        "velora.cart.redis_fallback_active",
        () => Volatile.Read(ref cartRedisFallbackActive),
        description: "1 when the Redis cart store is serving from the in-process fallback, otherwise 0.");

    /// <summary>
    /// Updates the process-wide cart fallback gauge. The API registers a single cart store per
    /// process, so the last state reported by <c>RedisCartSessionStore</c> is the observable value.
    /// </summary>
    public static void SetCartRedisFallbackActive(bool active) =>
        Volatile.Write(ref cartRedisFallbackActive, active ? 1 : 0);

    public static readonly Counter<long> OutboxProcessed = Meter.CreateCounter<long>(
        "velora.outbox.processed",
        unit: "{message}",
        description: "Outbox messages successfully dispatched.");

    public static readonly Counter<long> OutboxFailed = Meter.CreateCounter<long>(
        "velora.outbox.failed",
        unit: "{message}",
        description: "Outbox dispatch attempts that failed and will be retried or dead-lettered.");

    public static readonly Counter<long> OutboxDeadLettered = Meter.CreateCounter<long>(
        "velora.outbox.dead_lettered",
        unit: "{message}",
        description: "Outbox messages that exhausted their retry budget.");

    public static readonly Histogram<double> OutboxBatchDuration = Meter.CreateHistogram<double>(
        "velora.outbox.batch.duration",
        unit: "ms",
        description: "Duration of one outbox relay pass.");
}
