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
    private static int emailOutboxPending;
    private static int emailOutboxDeadLettered;
    private static long emailOutboxOldestPendingAgeMilliseconds;
    private static long outboxPending;
    private static long outboxDeadLettered;
    private static long outboxOldestPendingAgeMilliseconds;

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

    public static readonly Counter<long> EmailOutboxSent = Meter.CreateCounter<long>(
        "velora.email.outbox.sent",
        unit: "{message}",
        description: "Email outbox messages delivered through the configured sender.");

    public static readonly Counter<long> EmailOutboxFailed = Meter.CreateCounter<long>(
        "velora.email.outbox.failed",
        unit: "{message}",
        description: "Email outbox delivery attempts that failed and will be retried or dead-lettered.");

    public static readonly Counter<long> EmailOutboxDeadLettered = Meter.CreateCounter<long>(
        "velora.email.outbox.dead_lettered",
        unit: "{message}",
        description: "Email outbox messages that exhausted their retry budget.");

    public static readonly Counter<long> EmailOutboxNotConfigured = Meter.CreateCounter<long>(
        "velora.email.outbox.not_configured",
        unit: "{message}",
        description: "Email outbox messages left pending because no SMTP relay is configured.");

    public static readonly ObservableGauge<int> EmailOutboxPending = Meter.CreateObservableGauge(
        "velora.email.outbox.pending",
        () => Volatile.Read(ref emailOutboxPending),
        description: "Email outbox rows waiting for delivery (sent_at and dead_lettered_at are null).");

    public static readonly ObservableGauge<int> EmailOutboxDeadLetteredRows = Meter.CreateObservableGauge(
        "velora.email.outbox.dead_lettered",
        () => Volatile.Read(ref emailOutboxDeadLettered),
        description: "Email outbox rows currently dead-lettered.");

    // Unit "s" makes Prometheus export velora_email_outbox_oldest_pending_age_seconds (0 when empty).
    public static readonly ObservableGauge<double> EmailOutboxOldestPendingAge = Meter.CreateObservableGauge(
        "velora.email.outbox.oldest_pending_age",
        () => Volatile.Read(ref emailOutboxOldestPendingAgeMilliseconds) / 1000.0,
        unit: "s",
        description: "Age of the oldest pending email outbox row in seconds; 0 when none are pending.");

    /// <summary>
    /// Updates the email-outbox backlog gauges from the latest readiness check. The values are a
    /// snapshot until the next check runs, matching the cart fallback gauge's process-wide pattern.
    /// </summary>
    public static void SetEmailOutboxBacklog(int pending, int deadLettered, TimeSpan oldestPendingAge)
    {
        var ageMilliseconds = oldestPendingAge > TimeSpan.Zero
            ? (long)oldestPendingAge.TotalMilliseconds
            : 0L;
        Volatile.Write(ref emailOutboxPending, Math.Max(0, pending));
        Volatile.Write(ref emailOutboxDeadLettered, Math.Max(0, deadLettered));
        Volatile.Write(ref emailOutboxOldestPendingAgeMilliseconds, ageMilliseconds);
    }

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

    public static readonly ObservableGauge<long> OutboxPending = Meter.CreateObservableGauge(
        "velora.outbox.pending",
        () => Volatile.Read(ref outboxPending),
        description: "Outbox rows waiting for dispatch (processed_at and dead_lettered_at are null).");

    public static readonly ObservableGauge<long> OutboxDeadLetteredRows = Meter.CreateObservableGauge(
        "velora.outbox.dead_lettered",
        () => Volatile.Read(ref outboxDeadLettered),
        description: "Outbox rows currently dead-lettered.");

    // Unit "s" exports velora_outbox_oldest_pending_age_seconds (0 when empty).
    public static readonly ObservableGauge<double> OutboxOldestPendingAge = Meter.CreateObservableGauge(
        "velora.outbox.oldest_pending_age",
        () => Volatile.Read(ref outboxOldestPendingAgeMilliseconds) / 1000.0,
        unit: "s",
        description: "Age of the oldest pending outbox row in seconds; 0 when none are pending.");

    /// <summary>
    /// Updates outbox backlog gauges from the latest readiness check or admin stats query.
    /// Values are a process-wide snapshot until refreshed, matching the email/cart gauge pattern.
    /// </summary>
    public static void SetOutboxBacklog(long pending, long deadLettered, TimeSpan oldestPendingAge)
    {
        var ageMilliseconds = oldestPendingAge > TimeSpan.Zero
            ? (long)oldestPendingAge.TotalMilliseconds
            : 0L;
        Volatile.Write(ref outboxPending, Math.Max(0, pending));
        Volatile.Write(ref outboxDeadLettered, Math.Max(0, deadLettered));
        Volatile.Write(ref outboxOldestPendingAgeMilliseconds, ageMilliseconds);
    }
}
