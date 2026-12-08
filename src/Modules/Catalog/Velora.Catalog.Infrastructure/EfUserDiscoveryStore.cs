using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class EfUserDiscoveryStore(CatalogDbContext dbContext) : IUserDiscoveryStore
{
    public async Task<IReadOnlyList<UserGarage>> ListCollectionsAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var collections = await dbContext.UserCollections.AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderBy(c => c.Name)
            .ToListAsync(cancellationToken);

        var ids = collections.Select(c => c.Id).ToList();
        var vehicles = ids.Count == 0
            ? []
            : await dbContext.UserCollectionVehicles.AsNoTracking()
                .Where(v => ids.Contains(v.CollectionId))
                .OrderBy(v => v.AddedAt)
                .ToListAsync(cancellationToken);

        var byCollection = vehicles.GroupBy(v => v.CollectionId).ToDictionary(g => g.Key, g => g.ToList());

        return collections.Select(c => new UserGarage(
            c.Id,
            c.UserId,
            c.Name,
            c.CreatedAt,
            c.UpdatedAt,
            byCollection.TryGetValue(c.Id, out var vs)
                ? vs.Select(v => new UserCollectionVehicle(v.VehicleId, v.Note, v.AddedAt, v.UpdatedAt)).ToList()
                : [])).ToList();
    }

    public async Task<UserGarage?> GetCollectionAsync(Guid userId, Guid collectionId, CancellationToken cancellationToken = default)
    {
        var collections = await ListCollectionsAsync(userId, cancellationToken);
        return collections.FirstOrDefault(c => c.Id == collectionId);
    }

    public Task<int> CountCollectionsAsync(Guid userId, CancellationToken cancellationToken = default) =>
        dbContext.UserCollections.CountAsync(c => c.UserId == userId, cancellationToken);

    public async Task<UserGarage> CreateCollectionAsync(Guid userId, string name, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var normalizedName = name.Trim();

        // no-double: return an existing collection instead of duplicating a name for the same user.
        var ownedCollections = await dbContext.UserCollections.AsNoTracking()
            .Where(c => c.UserId == userId)
            .ToListAsync(cancellationToken);
        var existing = ownedCollections.FirstOrDefault(c => string.Equals(c.Name, normalizedName, StringComparison.OrdinalIgnoreCase));
        if (existing is not null)
        {
            var existingList = await ListCollectionsAsync(userId, cancellationToken);
            var match = existingList.First(c => c.Id == existing.Id);
            return match;
        }

        var entity = new UserCollectionEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Name = name,
            CreatedAt = now,
            UpdatedAt = now,
        };

        dbContext.UserCollections.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        return new UserGarage(entity.Id, entity.UserId, entity.Name, entity.CreatedAt, entity.UpdatedAt, []);
    }

    public async Task<bool> DeleteCollectionAsync(Guid userId, Guid collectionId, CancellationToken cancellationToken = default)
    {
        var collection = await dbContext.UserCollections.FirstOrDefaultAsync(c => c.Id == collectionId && c.UserId == userId, cancellationToken);
        if (collection is null) return false;

        var vehicles = await dbContext.UserCollectionVehicles.Where(v => v.CollectionId == collectionId).ToListAsync(cancellationToken);
        dbContext.UserCollectionVehicles.RemoveRange(vehicles);
        dbContext.UserCollections.Remove(collection);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> AddVehicleAsync(Guid userId, Guid collectionId, string vehicleId, string? note, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var ownsCollection = await dbContext.UserCollections.AnyAsync(c => c.Id == collectionId && c.UserId == userId, cancellationToken);
        if (!ownsCollection) return false;

        var existing = await dbContext.UserCollectionVehicles.FirstOrDefaultAsync(
            v => v.CollectionId == collectionId && v.VehicleId == vehicleId,
            cancellationToken);

        if (existing is not null)
        {
            // no-double: re-adding an existing vehicle only updates note when provided.
            if (note is not null) existing.Note = note;
            existing.UpdatedAt = now;
        }
        else
        {
            dbContext.UserCollectionVehicles.Add(new UserCollectionVehicleEntity
            {
                CollectionId = collectionId,
                VehicleId = vehicleId,
                Note = note,
                AddedAt = now,
                UpdatedAt = now,
            });
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await TouchCollectionAsync(collectionId, now, cancellationToken);
        return true;
    }

    public async Task<bool> RemoveVehicleAsync(Guid userId, Guid collectionId, string vehicleId, CancellationToken cancellationToken = default)
    {
        var ownsCollection = await dbContext.UserCollections.AnyAsync(c => c.Id == collectionId && c.UserId == userId, cancellationToken);
        if (!ownsCollection) return false;

        var existing = await dbContext.UserCollectionVehicles.FirstOrDefaultAsync(
            v => v.CollectionId == collectionId && v.VehicleId == vehicleId,
            cancellationToken);
        if (existing is null) return false;

        dbContext.UserCollectionVehicles.Remove(existing);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> SetVehicleNoteAsync(Guid userId, Guid collectionId, string vehicleId, string? note, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var ownsCollection = await dbContext.UserCollections.AnyAsync(c => c.Id == collectionId && c.UserId == userId, cancellationToken);
        if (!ownsCollection) return false;

        var existing = await dbContext.UserCollectionVehicles.FirstOrDefaultAsync(
            v => v.CollectionId == collectionId && v.VehicleId == vehicleId,
            cancellationToken);
        if (existing is null) return false;

        existing.Note = note;
        existing.UpdatedAt = now;
        await dbContext.SaveChangesAsync(cancellationToken);
        await TouchCollectionAsync(collectionId, now, cancellationToken);
        return true;
    }

    public async Task<IReadOnlyList<UserSavedSearch>> ListSavedSearchesAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var saved = await dbContext.UserSavedSearches.AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(cancellationToken);

        return saved.Select(s => new UserSavedSearch(s.Id, s.UserId, s.Name, s.ParamsJson, s.CreatedAt, s.UpdatedAt)).ToList();
    }

    public Task<int> CountSavedSearchesAsync(Guid userId, CancellationToken cancellationToken = default) =>
        dbContext.UserSavedSearches.CountAsync(s => s.UserId == userId, cancellationToken);

    public async Task<UserSavedSearch> CreateSavedSearchAsync(Guid userId, string name, string paramsJson, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var entity = new UserSavedSearchEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Name = name,
            ParamsJson = paramsJson,
            CreatedAt = now,
            UpdatedAt = now,
        };

        dbContext.UserSavedSearches.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        return new UserSavedSearch(entity.Id, entity.UserId, entity.Name, entity.ParamsJson, entity.CreatedAt, entity.UpdatedAt);
    }

    public async Task<bool> DeleteSavedSearchAsync(Guid userId, Guid savedSearchId, CancellationToken cancellationToken = default)
    {
        var saved = await dbContext.UserSavedSearches.FirstOrDefaultAsync(s => s.Id == savedSearchId && s.UserId == userId, cancellationToken);
        if (saved is null) return false;

        dbContext.UserSavedSearches.Remove(saved);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    // ---------- Alerts + Rules + Notifications ----------

    public async Task<IReadOnlyList<UserAlertRule>> ListAlertRulesAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var rules = await dbContext.UserAlertRules.AsNoTracking()
            .Where(r => r.UserId == userId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

        return rules.Select(ToAlertRule).ToList();
    }

    public async Task<UserAlertRule?> GetAlertRuleAsync(Guid userId, Guid ruleId, CancellationToken cancellationToken = default)
    {
        var rule = await dbContext.UserAlertRules.AsNoTracking().FirstOrDefaultAsync(r => r.Id == ruleId && r.UserId == userId, cancellationToken);
        return rule is null ? null : ToAlertRule(rule);
    }

    public Task<int> CountAlertRulesAsync(Guid userId, CancellationToken cancellationToken = default) =>
        dbContext.UserAlertRules.CountAsync(r => r.UserId == userId, cancellationToken);

    public async Task<UserAlertRule> CreateAlertRuleAsync(Guid userId, string name, string paramsJson, bool isActive, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var entity = new UserAlertRuleEntity
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Name = name,
            ParamsJson = paramsJson,
            IsActive = isActive,
            CreatedAt = now,
            UpdatedAt = now,
        };

        dbContext.UserAlertRules.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        return ToAlertRule(entity);
    }

    public async Task<bool> SetAlertRuleActiveAsync(Guid userId, Guid ruleId, bool isActive, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var rule = await dbContext.UserAlertRules.FirstOrDefaultAsync(r => r.Id == ruleId && r.UserId == userId, cancellationToken);
        if (rule is null) return false;

        rule.IsActive = isActive;
        rule.UpdatedAt = now;
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> DeleteAlertRuleAsync(Guid userId, Guid ruleId, CancellationToken cancellationToken = default)
    {
        var rule = await dbContext.UserAlertRules.FirstOrDefaultAsync(r => r.Id == ruleId && r.UserId == userId, cancellationToken);
        if (rule is null) return false;

        dbContext.UserAlertRules.Remove(rule);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    public Task<bool> HasNotificationAsync(Guid ruleId, string vehicleId, string eventType, CancellationToken cancellationToken = default) =>
        dbContext.UserNotifications.AnyAsync(
            n => n.RuleId == ruleId && n.VehicleId == vehicleId && n.EventType == eventType,
            cancellationToken);

    public async Task AddNotificationAsync(UserNotification notification, CancellationToken cancellationToken = default)
    {
        dbContext.UserNotifications.Add(new UserNotificationEntity
        {
            Id = notification.Id,
            UserId = notification.UserId,
            RuleId = notification.RuleId,
            VehicleId = notification.VehicleId,
            Title = notification.Title,
            Body = notification.Body,
            EventType = notification.EventType,
            CreatedAt = notification.CreatedAt,
            IsRead = notification.IsRead,
            ReadAt = notification.ReadAt,
        });

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<UserNotification>> ListNotificationsAsync(Guid userId, bool unreadOnly = false, int limit = 50, CancellationToken cancellationToken = default)
    {
        var query = dbContext.UserNotifications.AsNoTracking().Where(n => n.UserId == userId);
        if (unreadOnly) query = query.Where(n => !n.IsRead);

        var notifications = await query
            .OrderByDescending(n => n.CreatedAt)
            .Take(limit)
            .ToListAsync(cancellationToken);

        return notifications.Select(ToNotification).ToList();
    }

    public async Task<bool> MarkNotificationReadAsync(Guid userId, Guid notificationId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var notification = await dbContext.UserNotifications.FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId, cancellationToken);
        if (notification is null) return false;

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            notification.ReadAt = now;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return true;
    }

    public async Task<int> MarkAllNotificationsReadAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var unread = await dbContext.UserNotifications.Where(n => n.UserId == userId && !n.IsRead).ToListAsync(cancellationToken);
        foreach (var notification in unread)
        {
            notification.IsRead = true;
            notification.ReadAt = now;
        }

        if (unread.Count > 0) await dbContext.SaveChangesAsync(cancellationToken);
        return unread.Count;
    }

    public async Task<bool> DeleteNotificationAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default)
    {
        var notification = await dbContext.UserNotifications.FirstOrDefaultAsync(n => n.Id == notificationId && n.UserId == userId, cancellationToken);
        if (notification is null) return false;

        dbContext.UserNotifications.Remove(notification);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static UserAlertRule ToAlertRule(UserAlertRuleEntity entity) => new(
        entity.Id,
        entity.UserId,
        entity.Name,
        entity.ParamsJson,
        entity.IsActive,
        entity.CreatedAt,
        entity.UpdatedAt);

    private static UserNotification ToNotification(UserNotificationEntity entity) => new(
        entity.Id,
        entity.UserId,
        entity.RuleId,
        entity.VehicleId,
        entity.Title,
        entity.Body,
        entity.EventType,
        entity.CreatedAt,
        entity.IsRead,
        entity.ReadAt);

    private async Task TouchCollectionAsync(Guid collectionId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        var collection = await dbContext.UserCollections.FirstOrDefaultAsync(c => c.Id == collectionId, cancellationToken);
        if (collection is null) return;

        collection.UpdatedAt = now;
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
