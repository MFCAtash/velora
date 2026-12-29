using Microsoft.EntityFrameworkCore;
using Velora.Commerce.Application.SellerSubmissions;
using Velora.Commerce.Domain.SellerSubmissions;

namespace Velora.Commerce.Infrastructure;

/// <summary>Owner-scoped persistence for Commerce-owned seller decision notifications.</summary>
public sealed class SellerNotificationRepository(CommerceDbContext dbContext) : ISellerNotificationRepository
{
    public void Add(SellerNotification notification) =>
        dbContext.SellerNotifications.Add(notification);

    public async Task<IReadOnlyList<SellerNotification>> ListForOwnerAsync(
        Guid ownerUserId,
        bool unreadOnly,
        int limit,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.SellerNotifications
            .AsNoTracking()
            .Where(notification => notification.OwnerUserId == ownerUserId);
        if (unreadOnly)
        {
            query = query.Where(notification => !notification.IsRead);
        }

        return await query
            .OrderByDescending(notification => notification.CreatedAt)
            .ThenByDescending(notification => notification.Id)
            .Take(Math.Max(1, limit))
            .ToListAsync(cancellationToken);
    }

    public async Task<bool> MarkReadAsync(
        Guid ownerUserId,
        Guid notificationId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        var notification = await dbContext.SellerNotifications
            .FirstOrDefaultAsync(
                item => item.Id == notificationId && item.OwnerUserId == ownerUserId,
                cancellationToken);
        if (notification is null)
        {
            return false;
        }

        if (!notification.IsRead)
        {
            notification.MarkRead(now);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return true;
    }

    public async Task<int> MarkAllReadAsync(
        Guid ownerUserId,
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        var unread = await dbContext.SellerNotifications
            .Where(notification => notification.OwnerUserId == ownerUserId && !notification.IsRead)
            .ToListAsync(cancellationToken);
        foreach (var notification in unread)
        {
            notification.MarkRead(now);
        }

        if (unread.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return unread.Count;
    }
}
