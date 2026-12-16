using System.Text.RegularExpressions;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public static class EngagementTypes
{
    public const string Search = "Search";
    public const string View = "View";
    public const string QuickView = "QuickView";
    public const string Compare = "Compare";
    public const string Favorite = "Favorite";
    public const string Unfavorite = "Unfavorite";
    public const string SavedSearch = "SavedSearch";
    public const string Suggestion = "Suggestion";

    public static readonly HashSet<string> Allowed = new(StringComparer.Ordinal)
    {
        Search, View, QuickView, Compare, Favorite, Unfavorite, SavedSearch, Suggestion,
    };
}

/// <summary>Validate + record an anonymous catalog engagement event. No PII is accepted.</summary>
public sealed record RecordEngagementCommand(
    string EventType,
    string? VehicleId,
    int? ResultCount) : ICommand<bool>;

public sealed class RecordEngagementValidator
{
    private static readonly Regex VehicleIdShape = new("^[A-Za-z0-9._-]{1,120}$", RegexOptions.Compiled);

    public static bool TryValidate(RecordEngagementCommand command, out string error)
    {
        error = string.Empty;

        if (string.IsNullOrWhiteSpace(command.EventType) || !EngagementTypes.Allowed.Contains(command.EventType.Trim()))
        {
            error = "engagement.eventType.invalid";
            return false;
        }

        if (command.VehicleId is not null)
        {
            var vehicleId = command.VehicleId.Trim();
            if (vehicleId.Length == 0 || !VehicleIdShape.IsMatch(vehicleId))
            {
                error = "engagement.vehicleId.invalid";
                return false;
            }
        }

        if (command.ResultCount is < 0 or > 100_000)
        {
            error = "engagement.resultCount.invalid";
            return false;
        }

        return true;
    }
}

public sealed class RecordEngagementHandler(IEngagementEventStore store, IVehicleRepository repository, IClock clock)
    : ICommandHandler<RecordEngagementCommand, bool>
{
    public async Task<bool> HandleAsync(RecordEngagementCommand command, CancellationToken cancellationToken = default)
    {
        if (!RecordEngagementValidator.TryValidate(command, out _)) return false;

        var vehicleId = command.VehicleId?.Trim();
        if (!string.IsNullOrEmpty(vehicleId))
        {
            var vehicle = await repository.GetPublicByIdAsync(vehicleId, cancellationToken);
            if (vehicle is null) return false;   // no events for invented / unknown vehicles
        }

        var engagementEvent = new EngagementEvent(
            Guid.NewGuid(),
            command.EventType.Trim(),
            vehicleId,
            command.ResultCount,
            clock.UtcNow);

        await store.AddAsync(engagementEvent, cancellationToken);
        return true;
    }
}

public sealed record GetEngagementSummaryQuery(int Days = 30, int TopVehicles = 10) : IQuery<EngagementSummary>;

public sealed class GetEngagementSummaryHandler(IEngagementEventStore store, IClock clock)
    : IQueryHandler<GetEngagementSummaryQuery, EngagementSummary>
{
    public async Task<EngagementSummary> HandleAsync(GetEngagementSummaryQuery query, CancellationToken cancellationToken = default)
    {
        var days = Math.Clamp(query.Days, 1, 365);
        var topVehicles = Math.Clamp(query.TopVehicles, 1, 50);
        var since = clock.UtcNow.AddDays(-days);
        return await store.SummarizeAsync(since, topVehicles, cancellationToken);
    }
}
