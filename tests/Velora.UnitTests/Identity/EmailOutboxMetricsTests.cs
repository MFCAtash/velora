using System.Diagnostics.Metrics;
using Velora.BuildingBlocks.Application;

namespace Velora.UnitTests.Identity;

/// <summary>Unit tests for the email-outbox OTel instruments (names, units and gauge snapshots).</summary>
public sealed class EmailOutboxMetricsTests
{
    [Fact]
    public void Email_outbox_instruments_are_defined_on_the_velora_meter_with_expected_units()
    {
        Assert.Equal("Velora", VeloraDiagnostics.EmailOutboxSent.Meter.Name);
        Assert.Equal("{message}", VeloraDiagnostics.EmailOutboxSent.Unit);
        Assert.Equal("{message}", VeloraDiagnostics.EmailOutboxFailed.Unit);
        Assert.Equal("{message}", VeloraDiagnostics.EmailOutboxDeadLettered.Unit);
        Assert.Equal("{message}", VeloraDiagnostics.EmailOutboxNotConfigured.Unit);
        Assert.Equal("s", VeloraDiagnostics.EmailOutboxOldestPendingAge.Unit);
        Assert.Equal("velora.email.outbox.sent", VeloraDiagnostics.EmailOutboxSent.Name);
        Assert.Equal("velora.email.outbox.failed", VeloraDiagnostics.EmailOutboxFailed.Name);
        Assert.Equal("velora.email.outbox.dead_lettered", VeloraDiagnostics.EmailOutboxDeadLettered.Name);
        Assert.Equal("velora.email.outbox.not_configured", VeloraDiagnostics.EmailOutboxNotConfigured.Name);
        Assert.Equal("velora.email.outbox.pending", VeloraDiagnostics.EmailOutboxPending.Name);
        Assert.Equal("velora.email.outbox.dead_lettered", VeloraDiagnostics.EmailOutboxDeadLetteredRows.Name);
        Assert.Equal("velora.email.outbox.oldest_pending_age", VeloraDiagnostics.EmailOutboxOldestPendingAge.Name);
    }

    [Fact]
    public void Email_outbox_gauges_publish_the_latest_backlog_snapshot()
    {
        try
        {
            VeloraDiagnostics.SetEmailOutboxBacklog(3, 1, TimeSpan.FromSeconds(12.5));

            using var listener = new MeterListener();
            var observed = new Dictionary<string, double>(StringComparer.Ordinal);
            listener.InstrumentPublished = (instrument, meterListener) =>
            {
                if (instrument.Meter.Name == VeloraDiagnostics.Name
                    && instrument.Name.StartsWith("velora.email.outbox.", StringComparison.Ordinal))
                {
                    meterListener.EnableMeasurementEvents(instrument);
                }
            };
            listener.SetMeasurementEventCallback<int>((instrument, measurement, _, _) =>
                observed[instrument.Name] = measurement);
            listener.SetMeasurementEventCallback<double>((instrument, measurement, _, _) =>
                observed[instrument.Name] = measurement);
            listener.Start();
            listener.RecordObservableInstruments();

            Assert.Equal(3d, observed["velora.email.outbox.pending"]);
            Assert.Equal(1d, observed["velora.email.outbox.dead_lettered"]);
            Assert.Equal(12.5d, observed["velora.email.outbox.oldest_pending_age"]);
        }
        finally
        {
            VeloraDiagnostics.SetEmailOutboxBacklog(0, 0, TimeSpan.Zero);
        }
    }
}
