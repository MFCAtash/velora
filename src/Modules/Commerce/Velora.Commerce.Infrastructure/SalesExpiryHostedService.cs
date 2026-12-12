using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Domain.Sales;

namespace Velora.Commerce.Infrastructure;

/// <summary>Periodically expires unanswered sent quotations. Terminal states are untouched.</summary>
public sealed class SalesExpiryHostedService(IServiceScopeFactory scopeFactory, ILogger<SalesExpiryHostedService> logger) : BackgroundService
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
                var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
                var clock = scope.ServiceProvider.GetRequiredService<IClock>();
                var now = clock.UtcNow;
                var due = await db.Quotations
                    .Where(q => q.Status == QuotationStatus.Sent && q.ExpiresAt <= now)
                    .Take(500)
                    .ToListAsync(stoppingToken);

                foreach (var quotation in due)
                {
                    quotation.ExpireIfDue(now);
                }

                if (due.Count > 0)
                {
                    await db.SaveChangesAsync(stoppingToken);
                    if (logger.IsEnabled(LogLevel.Information))
                    {
                        logger.LogInformation("Expired {Count} sent quotations", due.Count);
                    }
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Sales expiry sweep failed");
            }
        }
    }
}
