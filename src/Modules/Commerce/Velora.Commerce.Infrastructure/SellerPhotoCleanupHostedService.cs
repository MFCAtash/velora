using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Velora.BuildingBlocks.Domain;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Application.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

/// <summary>
/// Periodically removes staged seller photos that were uploaded but never claimed by a
/// submission (abandoned draft, failed submit, removed photo). Mirrors the 24h server draft TTL.
/// </summary>
public sealed class SellerPhotoCleanupHostedService(
    IServiceScopeFactory scopeFactory,
    ILogger<SellerPhotoCleanupHostedService> logger) : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(1);
    private const int BatchSize = 100;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(Interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }

            try
            {
                await CleanupAsync(stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogWarning(exception, "Seller photo cleanup pass failed; will retry on the next interval.");
            }
        }
    }

    internal async Task<int> CleanupAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<ISellerSubmissionRepository>();
        var store = scope.ServiceProvider.GetRequiredService<ISellerPhotoStore>();
        var unitOfWork = scope.ServiceProvider.GetRequiredService<ICommerceUnitOfWork>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        var cutoff = clock.UtcNow - SellerPhotoLimits.UnclaimedLifetime;
        var expired = await repository.ListExpiredUnclaimedUploadsAsync(cutoff, BatchSize, cancellationToken);
        var removed = 0;
        foreach (var upload in expired)
        {
            try
            {
                await store.DeleteAsync(upload.File, cancellationToken);
                repository.RemoveUpload(upload);
                removed++;
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                // Keep the row so the next pass retries the binary deletion.
                logger.LogWarning(exception, "Failed to delete expired staged seller photo {UploadId}.", upload.Id);
            }
        }

        if (removed > 0)
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return removed;
    }
}
