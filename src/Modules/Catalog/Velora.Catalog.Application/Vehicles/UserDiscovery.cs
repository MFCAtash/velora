using System.Text.Json;
using System.Text.RegularExpressions;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public static class UserDiscoveryLimits
{
    public const int NameMaxLength = 80;
    public const int NoteMaxLength = 2000;
    public const int SavedSearchesMax = 50;
    public const int CollectionsMax = 30;

    public static readonly HashSet<string> SavedSearchKeys = new(StringComparer.Ordinal)
    {
        "brand", "search", "bodyType", "fuelType", "sort", "view",
    };
}

public sealed record UserCollectionDto(
    Guid Id,
    string Name,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    IReadOnlyList<UserCollectionVehicleDto> Vehicles);

public sealed record UserCollectionVehicleDto(
    string VehicleId,
    string? Note,
    DateTimeOffset AddedAt,
    DateTimeOffset UpdatedAt);

public sealed record UserSavedSearchDto(
    Guid Id,
    string Name,
    IReadOnlyDictionary<string, string> Params,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

// ---------- commands / queries ----------

public sealed record ListUserCollectionsQuery : IQuery<IReadOnlyList<UserCollectionDto>>;

public sealed record CreateUserCollectionCommand(string Name) : ICommand<UserCollectionDto>;

public sealed record DeleteUserCollectionCommand(Guid CollectionId) : ICommand<bool>;

public sealed record AddUserCollectionVehicleCommand(Guid CollectionId, string VehicleId, string? Note) : ICommand<bool>;

public sealed record RemoveUserCollectionVehicleCommand(Guid CollectionId, string VehicleId) : ICommand<bool>;

public sealed record SetUserCollectionVehicleNoteCommand(Guid CollectionId, string VehicleId, string? Note) : ICommand<bool>;

public sealed record ListUserSavedSearchesQuery : IQuery<IReadOnlyList<UserSavedSearchDto>>;

public sealed record CreateUserSavedSearchCommand(string Name, IReadOnlyDictionary<string, string> Params) : ICommand<UserSavedSearchDto>;

public sealed record DeleteUserSavedSearchCommand(Guid SavedSearchId) : ICommand<bool>;

// ---------- validation ----------

public static class UserDiscoveryValidator
{
    private static readonly Regex EmailPattern = new(@"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    private static readonly Regex PhonePattern = new(@"(?<!\d)(?:\+?\d[\s-]?){7,15}(?!\d)", RegexOptions.Compiled);
    private static readonly Regex CardPattern = new(@"(?<!\d)(?:\d[ -]?){13,19}(?!\d)", RegexOptions.Compiled);
    private static readonly Regex SecretPattern = new(@"(?i)(BEGIN (RSA|OPENSSH|EC|PGP) PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[baprs]-|sk-[A-Za-z0-9]{20,})", RegexOptions.Compiled);
    private static readonly Regex VehicleIdPattern = new("^[A-Za-z0-9._-]{1,120}$", RegexOptions.Compiled);

    public static string RequireName(string? name, string field = "name")
    {
        var clean = (name ?? string.Empty).Trim();
        if (clean.Length == 0) throw new ArgumentException($"{field}.empty");
        if (clean.Length > UserDiscoveryLimits.NameMaxLength) throw new ArgumentException($"{field}.tooLong");
        RejectProhibitedContent(clean, field);
        return clean;
    }

    public static string RequireVehicleId(string? vehicleId)
    {
        var clean = (vehicleId ?? string.Empty).Trim();
        if (!VehicleIdPattern.IsMatch(clean)) throw new ArgumentException("vehicleId.invalid");
        return clean;
    }

    public static string? SanitizeNote(string? note)
    {
        if (note is null) return null;
        var clean = note.Trim();
        if (clean.Length == 0) return null;
        if (clean.Length > UserDiscoveryLimits.NoteMaxLength) throw new ArgumentException("note.tooLong");
        RejectProhibitedContent(clean, "note");
        return clean;
    }

    public static void RejectProhibitedContent(string value, string field)
    {
        if (EmailPattern.IsMatch(value) || PhonePattern.IsMatch(value) || CardPattern.IsMatch(value) || SecretPattern.IsMatch(value))
        {
            throw new ArgumentException($"{field}.prohibitedContent");
        }
    }

    public static Dictionary<string, string> SanitizeSavedSearchParams(IReadOnlyDictionary<string, string>? input)
    {
        var output = new Dictionary<string, string>(StringComparer.Ordinal);
        if (input is null) return output;

        foreach (var (key, value) in input)
        {
            if (!UserDiscoveryLimits.SavedSearchKeys.Contains(key)) continue;
            var clean = (value ?? string.Empty).Trim();
            if (clean.Length == 0) continue;
            if (clean.Length > 120) clean = clean[..120];
            RejectProhibitedContent(clean, $"params.{key}");
            output[key] = clean;
        }

        return output;
    }

    public static Dictionary<string, string> ParseSavedSearchParams(string? json)
    {
        try
        {
            var parsed = JsonSerializer.Deserialize<Dictionary<string, string>>(json ?? "{}");
            return parsed ?? new Dictionary<string, string>();
        }
        catch (JsonException)
        {
            return new Dictionary<string, string>();
        }
    }
}

// ---------- store ----------

public interface IUserDiscoveryStore
{
    Task<IReadOnlyList<UserGarage>> ListCollectionsAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserGarage?> GetCollectionAsync(Guid userId, Guid collectionId, CancellationToken cancellationToken = default);

    Task<int> CountCollectionsAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserGarage> CreateCollectionAsync(Guid userId, string name, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<bool> DeleteCollectionAsync(Guid userId, Guid collectionId, CancellationToken cancellationToken = default);

    Task<bool> AddVehicleAsync(Guid userId, Guid collectionId, string vehicleId, string? note, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<bool> RemoveVehicleAsync(Guid userId, Guid collectionId, string vehicleId, CancellationToken cancellationToken = default);

    Task<bool> SetVehicleNoteAsync(Guid userId, Guid collectionId, string vehicleId, string? note, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<UserSavedSearch>> ListSavedSearchesAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<int> CountSavedSearchesAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserSavedSearch> CreateSavedSearchAsync(Guid userId, string name, string paramsJson, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<bool> DeleteSavedSearchAsync(Guid userId, Guid savedSearchId, CancellationToken cancellationToken = default);

    // Alerts + Rules + Notifications
    Task<IReadOnlyList<UserAlertRule>> ListAlertRulesAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserAlertRule?> GetAlertRuleAsync(Guid userId, Guid ruleId, CancellationToken cancellationToken = default);

    Task<int> CountAlertRulesAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<UserAlertRule> CreateAlertRuleAsync(Guid userId, string name, string paramsJson, bool isActive, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<bool> SetAlertRuleActiveAsync(Guid userId, Guid ruleId, bool isActive, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<bool> DeleteAlertRuleAsync(Guid userId, Guid ruleId, CancellationToken cancellationToken = default);

    Task<bool> HasNotificationAsync(Guid ruleId, string vehicleId, string eventType, CancellationToken cancellationToken = default);

    Task AddNotificationAsync(UserNotification notification, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<UserNotification>> ListNotificationsAsync(Guid userId, bool unreadOnly = false, int limit = 50, CancellationToken cancellationToken = default);

    Task<bool> MarkNotificationReadAsync(Guid userId, Guid notificationId, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<int> MarkAllNotificationsReadAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default);

    Task<bool> DeleteNotificationAsync(Guid userId, Guid notificationId, CancellationToken cancellationToken = default);
}

// ---------- handlers ----------

public static class UserDiscoveryAuth
{
    public static Guid RequireUserId(ICurrentUser currentUser)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is not { } userId || userId == Guid.Empty)
        {
            throw new UnauthorizedAccessException("auth.required");
        }

        return userId;
    }
}

public sealed class ListUserCollectionsHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : IQueryHandler<ListUserCollectionsQuery, IReadOnlyList<UserCollectionDto>>
{
    public async Task<IReadOnlyList<UserCollectionDto>> HandleAsync(ListUserCollectionsQuery query, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var collections = await store.ListCollectionsAsync(userId, cancellationToken);
        return collections.Select(ToDto).ToList();
    }

    public static UserCollectionDto ToDto(UserGarage collection) => new(
        collection.Id,
        collection.Name,
        collection.CreatedAt,
        collection.UpdatedAt,
        collection.Vehicles.Select(v => new UserCollectionVehicleDto(v.VehicleId, v.Note, v.AddedAt, v.UpdatedAt)).ToList());
}

public sealed class CreateUserCollectionHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<CreateUserCollectionCommand, UserCollectionDto>
{
    public async Task<UserCollectionDto> HandleAsync(CreateUserCollectionCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var name = UserDiscoveryValidator.RequireName(command.Name);

        if (await store.CountCollectionsAsync(userId, cancellationToken) >= UserDiscoveryLimits.CollectionsMax)
        {
            throw new ArgumentException("collections.tooMany");
        }

        var created = await store.CreateCollectionAsync(userId, name, clock.UtcNow, cancellationToken);
        return ListUserCollectionsHandler.ToDto(created);
    }
}

public sealed class DeleteUserCollectionHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : ICommandHandler<DeleteUserCollectionCommand, bool>
{
    public async Task<bool> HandleAsync(DeleteUserCollectionCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.DeleteCollectionAsync(userId, command.CollectionId, cancellationToken);
    }
}

public sealed class AddUserCollectionVehicleHandler(IUserDiscoveryStore store, IVehicleRepository vehicles, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<AddUserCollectionVehicleCommand, bool>
{
    public async Task<bool> HandleAsync(AddUserCollectionVehicleCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var vehicleId = UserDiscoveryValidator.RequireVehicleId(command.VehicleId);
        var note = UserDiscoveryValidator.SanitizeNote(command.Note);

        // Object-level checks happen in the store query scoped by userId; vehicle must exist in verified Catalog.
        var vehicle = await vehicles.GetPublicByIdAsync(vehicleId, cancellationToken);
        if (vehicle is null) return false;

        return await store.AddVehicleAsync(userId, command.CollectionId, vehicleId, note, clock.UtcNow, cancellationToken);
    }
}

public sealed class RemoveUserCollectionVehicleHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : ICommandHandler<RemoveUserCollectionVehicleCommand, bool>
{
    public async Task<bool> HandleAsync(RemoveUserCollectionVehicleCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var vehicleId = UserDiscoveryValidator.RequireVehicleId(command.VehicleId);
        return await store.RemoveVehicleAsync(userId, command.CollectionId, vehicleId, cancellationToken);
    }
}

public sealed class SetUserCollectionVehicleNoteHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<SetUserCollectionVehicleNoteCommand, bool>
{
    public async Task<bool> HandleAsync(SetUserCollectionVehicleNoteCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var vehicleId = UserDiscoveryValidator.RequireVehicleId(command.VehicleId);
        var note = UserDiscoveryValidator.SanitizeNote(command.Note);
        return await store.SetVehicleNoteAsync(userId, command.CollectionId, vehicleId, note, clock.UtcNow, cancellationToken);
    }
}

public sealed class ListUserSavedSearchesHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : IQueryHandler<ListUserSavedSearchesQuery, IReadOnlyList<UserSavedSearchDto>>
{
    public async Task<IReadOnlyList<UserSavedSearchDto>> HandleAsync(ListUserSavedSearchesQuery query, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var saved = await store.ListSavedSearchesAsync(userId, cancellationToken);
        return saved.Select(ToDto).ToList();
    }

    public static UserSavedSearchDto ToDto(UserSavedSearch saved)
    {
        var parameters = ParseParams(saved.ParamsJson);
        return new UserSavedSearchDto(saved.Id, saved.Name, parameters, saved.CreatedAt, saved.UpdatedAt);
    }

    private static Dictionary<string, string> ParseParams(string json)
    {
        try
        {
            var parsed = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
            return parsed ?? new Dictionary<string, string>();
        }
        catch (JsonException)
        {
            return new Dictionary<string, string>();
        }
    }
}

public sealed class CreateUserSavedSearchHandler(IUserDiscoveryStore store, ICurrentUser currentUser, IClock clock)
    : ICommandHandler<CreateUserSavedSearchCommand, UserSavedSearchDto>
{
    public async Task<UserSavedSearchDto> HandleAsync(CreateUserSavedSearchCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        var name = UserDiscoveryValidator.RequireName(command.Name);
        var safeParams = UserDiscoveryValidator.SanitizeSavedSearchParams(command.Params);
        var paramsJson = JsonSerializer.Serialize(safeParams);

        if (await store.CountSavedSearchesAsync(userId, cancellationToken) >= UserDiscoveryLimits.SavedSearchesMax)
        {
            throw new ArgumentException("savedSearches.tooMany");
        }

        var created = await store.CreateSavedSearchAsync(userId, name, paramsJson, clock.UtcNow, cancellationToken);
        return ListUserSavedSearchesHandler.ToDto(created);
    }
}

public sealed class DeleteUserSavedSearchHandler(IUserDiscoveryStore store, ICurrentUser currentUser)
    : ICommandHandler<DeleteUserSavedSearchCommand, bool>
{
    public async Task<bool> HandleAsync(DeleteUserSavedSearchCommand command, CancellationToken cancellationToken = default)
    {
        var userId = UserDiscoveryAuth.RequireUserId(currentUser);
        return await store.DeleteSavedSearchAsync(userId, command.SavedSearchId, cancellationToken);
    }
}
