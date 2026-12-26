using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;
using Velora.Catalog.Domain.Vehicles.Events;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Due handler for <c>VehiclePublishScheduled</c> outbox rows (F5B). A scheduled row becomes due at
/// its scheduled instant; the handler re-reads the vehicle and publishes only when it is still
/// InReview and the current schedule is due, so a cancelled/rescheduled/stale message is a no-op.
/// </summary>
public sealed class VehicleScheduledPublishOutboxHandler(
    CatalogDbContext dbContext,
    IClock clock) : IOutboxHandler
{
    public string MessageType => nameof(VehiclePublishScheduled);

    public async Task HandleAsync(
        OutboxRelayItem message,
        CancellationToken cancellationToken = default)
    {
        string? vehicleId;
        try
        {
            using var document = JsonDocument.Parse(message.Payload);
            vehicleId = document.RootElement.TryGetProperty("vehicleId", out var idProperty)
                ? idProperty.GetString()
                : null;
        }
        catch (JsonException)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(vehicleId))
        {
            return;
        }

        var vehicle = await dbContext.Vehicles
            .FirstOrDefaultAsync(v => v.Id == vehicleId, cancellationToken)
            .ConfigureAwait(false);
        if (vehicle is null || vehicle.ScheduledPublishAt is null)
        {
            return;
        }

        var now = clock.UtcNow;
        if (vehicle.ScheduledPublishAt > now)
        {
            // A stale message for an earlier schedule; the newer message will publish when due.
            return;
        }

        if (vehicle.PublicationStatus != PublicationStatus.InReview)
        {
            return;
        }

        var published = vehicle.Publish(clock);
        if (published.IsSuccess)
        {
            await dbContext.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
        }
    }
}
