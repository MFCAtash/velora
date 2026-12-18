using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Velora.Identity.Infrastructure;

/// <summary>
/// Drains <see cref="EmailOutboxProcessor"/> on a timer. Disabled in integration tests via
/// <c>Email:Delivery:Enabled=false</c> so assertions can claim manually. When no SMTP host is
/// configured it leaves rows pending and logs once instead of burning attempts.
/// </summary>
public sealed class EmailOutboxHostedService(
    IServiceScopeFactory scopeFactory,
    IOptions<EmailOptions> options,
    ILogger<EmailOutboxHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var email = options.Value;
        if (!email.Delivery.Enabled)
        {
            logger.LogInformation("Email outbox delivery disabled by configuration; not polling.");
            return;
        }

        if (string.IsNullOrWhiteSpace(email.Smtp.Host))
        {
            logger.LogWarning("Email:Smtp:Host is not configured; email outbox rows will stay pending.");
            return;
        }

        var interval = email.Delivery.PollInterval > TimeSpan.Zero
            ? email.Delivery.PollInterval
            : TimeSpan.FromSeconds(10);

        using var timer = new PeriodicTimer(interval);
        do
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var processor = scope.ServiceProvider.GetRequiredService<EmailOutboxProcessor>();
                var result = await processor.ProcessBatchAsync(stoppingToken).ConfigureAwait(false);

                if (result.Claimed > 0 && logger.IsEnabled(LogLevel.Information))
                {
                    logger.LogInformation(
                        "Email outbox: claimed={Claimed} sent={Sent} failed={Failed} deadLetter={DeadLettered} notConfigured={NotConfigured}",
                        result.Claimed,
                        result.Sent,
                        result.Failed,
                        result.DeadLettered,
                        result.NotConfigured);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Email outbox pass failed; retrying on the next tick.");
            }
        }
        while (await WaitForNextTickAsync(timer, stoppingToken).ConfigureAwait(false));
    }

    private static async Task<bool> WaitForNextTickAsync(PeriodicTimer timer, CancellationToken stoppingToken)
    {
        try
        {
            return await timer.WaitForNextTickAsync(stoppingToken).ConfigureAwait(false);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            return false;
        }
    }
}
