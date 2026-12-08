using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public static class UserAlertEvents
{
    public const string MatchingVehicle = "MatchingVehicle";
    public const int MaxRules = 50;
    public const int MaxNotificationsPage = 100;
}

public sealed record UserAlertRuleDto(
    Guid Id,
    string Name,
    IReadOnlyDictionary<string, string> Params,
    bool IsActive,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

public sealed record UserNotificationDto(
    Guid Id,
    Guid RuleId,
    string VehicleId,
    string Title,
    string Body,
    string EventType,
    DateTimeOffset CreatedAt,
    bool IsRead,
    DateTimeOffset? ReadAt);

public sealed record ListUserAlertRulesQuery : IQuery<IReadOnlyList<UserAlertRuleDto>>;

public sealed record CreateUserAlertRuleCommand(
    string Name,
    IReadOnlyDictionary<string, string> Params,
    bool IsActive = true) : ICommand<UserAlertRuleDto>;

public sealed record DeleteUserAlertRuleCommand(Guid RuleId) : ICommand<bool>;

public sealed record SetUserAlertRuleActiveCommand(Guid RuleId, bool IsActive) : ICommand<bool>;

public sealed record CheckUserAlertsCommand(Guid? RuleId = null) : ICommand<int>;

public sealed record ListUserNotificationsQuery(bool UnreadOnly = false, int Limit = 50) : IQuery<IReadOnlyList<UserNotificationDto>>;

public sealed record MarkUserNotificationReadCommand(Guid NotificationId) : ICommand<bool>;

public sealed record MarkAllUserNotificationsReadCommand : ICommand<int>;

public sealed record DeleteUserNotificationCommand(Guid NotificationId) : ICommand<bool>;

public static class UserAlertMapper
{
    public static UserAlertRuleDto ToDto(UserAlertRule rule) => new(
        rule.Id,
        rule.Name,
        UserDiscoveryValidator.ParseSavedSearchParams(rule.ParamsJson),
        rule.IsActive,
        rule.CreatedAt,
        rule.UpdatedAt);

    public static UserNotificationDto ToDto(UserNotification notification) => new(
        notification.Id,
        notification.RuleId,
        notification.VehicleId,
        notification.Title,
        notification.Body,
        notification.EventType,
        notification.CreatedAt,
        notification.IsRead,
        notification.ReadAt);
}

public sealed class ListUserAlertRulesHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : IQueryHandler<ListUserAlertRulesQuery, IReadOnlyList<UserAlertRuleDto>>
{
    public async Task<IReadOnlyList<UserAlertRuleDto>> HandleAsync(ListUserAlertRulesQuery query, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var rules = await store.ListAlertRulesAsync(userId, cancellationToken);
        return rules.Select(UserAlertMapper.ToDto).ToList();
    }
}

public sealed class CreateUserAlertRuleHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<CreateUserAlertRuleCommand, UserAlertRuleDto>
{
    public async Task<UserAlertRuleDto> HandleAsync(CreateUserAlertRuleCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var name = UserDiscoveryValidator.RequireName(command.Name);
        var safeParams = UserDiscoveryValidator.SanitizeSavedSearchParams(command.Params);
        var paramsJson = System.Text.Json.JsonSerializer.Serialize(safeParams);

        if (await store.CountAlertRulesAsync(userId, cancellationToken) >= UserAlertEvents.MaxRules)
        {
            throw new ArgumentException("alerts.tooManyRules");
        }

        var created = await store.CreateAlertRuleAsync(userId, name, paramsJson, command.IsActive, clock.UtcNow, cancellationToken);
        return UserAlertMapper.ToDto(created);
    }
}

public sealed class DeleteUserAlertRuleHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : ICommandHandler<DeleteUserAlertRuleCommand, bool>
{
    public async Task<bool> HandleAsync(DeleteUserAlertRuleCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.DeleteAlertRuleAsync(userId, command.RuleId, cancellationToken);
    }
}

public sealed class SetUserAlertRuleActiveHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<SetUserAlertRuleActiveCommand, bool>
{
    public async Task<bool> HandleAsync(SetUserAlertRuleActiveCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.SetAlertRuleActiveAsync(userId, command.RuleId, command.IsActive, clock.UtcNow, cancellationToken);
    }
}

public sealed class CheckUserAlertsHandler(IUserDiscoveryStore store, IVehicleRepository vehicles, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<CheckUserAlertsCommand, int>
{
    public async Task<int> HandleAsync(CheckUserAlertsCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);

        List<UserAlertRule> rules;
        if (command.RuleId is { } ruleId)
        {
            var rule = await store.GetAlertRuleAsync(userId, ruleId, cancellationToken);
            if (rule is null) throw new ForbiddenAccessException("alerts.notOwned");   // no cross-user / invented rule checks
            rules = !rule.IsActive ? [] : [rule];
        }
        else
        {
            var all = await store.ListAlertRulesAsync(userId, cancellationToken);
            rules = all.Where(r => r.IsActive).ToList();
        }

        var created = 0;
        foreach (var rule in rules)
        {
            if (!rule.IsActive && command.RuleId is not null) continue;
            created += await CheckRuleAsync(userId, rule, cancellationToken);
        }

        return created;
    }

    private async Task<int> CheckRuleAsync(Guid userId, UserAlertRule rule, CancellationToken cancellationToken)
    {
        var parameters = UserDiscoveryValidator.ParseSavedSearchParams(rule.ParamsJson);

        string? Param(string key) => parameters.TryGetValue(key, out var value) && !string.IsNullOrWhiteSpace(value) ? value : null;

        var search = Param("search");
        var brand = Param("brand");
        var bodyType = Param("bodyType");
        var fuelType = Param("fuelType");

        var matches = await ListMatchingVehiclesAsync(brand, search, bodyType, fuelType, cancellationToken);

        var inserted = 0;
        foreach (var vehicle in matches)
        {
            // no-double per rule + vehicle + event type; append-only notification content.
            if (await store.HasNotificationAsync(rule.Id, vehicle.Id, UserAlertEvents.MatchingVehicle, cancellationToken)) continue;

            var titleName = string.Join(' ', new[] { vehicle.BrandName, vehicle.ModelName, vehicle.TrimName }
                .Where(s => !string.IsNullOrWhiteSpace(s)));

            var notification = new UserNotification(
                Guid.NewGuid(),
                userId,
                rule.Id,
                vehicle.Id,
                titleName.Length == 0 ? vehicle.Id : titleName,
                "Matches your saved-search rule. Verified Catalog data; no price/listing claim.",
                UserAlertEvents.MatchingVehicle,
                clock.UtcNow,
                IsRead: false,
                ReadAt: null);

            await store.AddNotificationAsync(notification, cancellationToken);
            inserted++;
        }

        return inserted;
    }

    private async Task<List<Vehicle>> ListMatchingVehiclesAsync(
        string? brand,
        string? search,
        string? bodyType,
        string? fuelType,
        CancellationToken cancellationToken)
    {
        const int pageSize = 100;
        var result = new List<Vehicle>();
        var page = 1;

        while (true)
        {
            var chunk = await vehicles.ListAsync(
                new VehicleQuery(page, pageSize, brand, search, bodyType, fuelType),
                cancellationToken);

            result.AddRange(chunk.Items);
            if (result.Count >= chunk.Total || chunk.Items.Count == 0 || result.Count >= 10_000) break;
            page++;
        }

        return result;
    }
}

public sealed class ListUserNotificationsHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : IQueryHandler<ListUserNotificationsQuery, IReadOnlyList<UserNotificationDto>>
{
    public async Task<IReadOnlyList<UserNotificationDto>> HandleAsync(ListUserNotificationsQuery query, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var limit = Math.Clamp(query.Limit, 1, UserAlertEvents.MaxNotificationsPage);
        var notifications = await store.ListNotificationsAsync(userId, query.UnreadOnly, limit, cancellationToken);
        return notifications.Select(UserAlertMapper.ToDto).ToList();
    }
}

public sealed class MarkUserNotificationReadHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<MarkUserNotificationReadCommand, bool>
{
    public async Task<bool> HandleAsync(MarkUserNotificationReadCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.MarkNotificationReadAsync(userId, command.NotificationId, clock.UtcNow, cancellationToken);
    }
}

public sealed class MarkAllUserNotificationsReadHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<MarkAllUserNotificationsReadCommand, int>
{
    public async Task<int> HandleAsync(MarkAllUserNotificationsReadCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.MarkAllNotificationsReadAsync(userId, clock.UtcNow, cancellationToken);
    }
}

public sealed class DeleteUserNotificationHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : ICommandHandler<DeleteUserNotificationCommand, bool>
{
    public async Task<bool> HandleAsync(DeleteUserNotificationCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.DeleteNotificationAsync(userId, command.NotificationId, cancellationToken);
    }
}
