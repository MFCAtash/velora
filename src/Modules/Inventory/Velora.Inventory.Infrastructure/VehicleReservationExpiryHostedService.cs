using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.BuildingBlocks.Infrastructure.Outbox;
using Velora.Inventory.Contracts.Events;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Infrastructure;

/// <summary>
/// Periodically expires due vehicle reservations and publishes
/// <c>inventory.vehicle_reservation.expired</c> per row (same outbox transaction).
/// Released or already-expired rows are untouched.
/// </summary>
public sealed class VehicleReservationExpiryHostedService(IServiceScopeFactory scopeFactory, ILogger<VehicleReservationExpiryHostedService> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(5);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(Interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<InventoryDbContext>();
                var clock = scope.ServiceProvider.GetRequiredService<IClock>();
                var now = clock.UtcNow;
                var due = await db.VehicleReservations
                    .Where(r => r.Status == VehicleReservationStatus.Active && r.ExpiresAt <= now)
                    .Take(500)
                    .ToListAsync(stoppingToken);

                var expired = 0;
                foreach (var reservation in due)
                {
                    if (!reservation.Expire(clock))
                    {
                        continue;
                    }

                    expired++;
                    var expiredEvent = new VehicleReservationExpired
                    {
                        OccurredAt = now,
                        OrderId = reservation.OrderId,
                        VehicleId = reservation.VehicleId,
                        ReservationId = reservation.Id,
                    };

                    db.OutboxMessages.Add(new OutboxMessage
                    {
                        Id = expiredEvent.EventId,
                        Module = "inventory",
                        Type = expiredEvent.EventName,
                        Payload = OutboxJson.Serialize(expiredEvent),
                        OccurredAt = now,
                        CorrelationId = expiredEvent.CorrelationId,
                        CausationId = expiredEvent.CausationId,
                    });
                }

                if (expired > 0)
                {
                    try
                    {
                        await db.SaveChangesAsync(stoppingToken);
                        if (logger.IsEnabled(LogLevel.Information))
                        {
                            logger.LogInformation("Expired {Count} vehicle reservations", expired);
                        }
                    }
                    catch (DbUpdateConcurrencyException)
                    {
                        // Another instance expired the same rows first (xmin); its outbox event
                        // is authoritative, so this pass drops its duplicate events.
                        logger.LogInformation("Skipped a vehicle reservation expiry batch won by another instance.");
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Vehicle reservation expiry sweep failed");
            }
        }
    }
}
