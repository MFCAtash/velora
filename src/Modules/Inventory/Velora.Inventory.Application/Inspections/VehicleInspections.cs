using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Inventory.Domain;

namespace Velora.Inventory.Application.Inspections;

/// <summary>One recorded checklist observation, as returned to callers.</summary>
public sealed record InspectionItemDto(string Code, string Status, string? Detail);

/// <summary>
/// The current recorded inspection for a vehicle. <see cref="Score"/> is null when the inspection
/// was not scored — the client must show "not scored" rather than a placeholder.
/// </summary>
public sealed record VehicleInspectionDto(
    string VehicleId,
    int? Score,
    string InspectorName,
    DateOnly InspectedOn,
    DateTimeOffset RecordedAt,
    string? Note,
    IReadOnlyList<InspectionItemDto> Items);

/// <summary>
/// Read/write access to the current inspection per vehicle. Implemented over the Inventory
/// DbContext; the unique index on <c>vehicle_id</c> is the one-report-per-vehicle backstop.
/// </summary>
public interface IVehicleInspectionRepository
{
    /// <summary>The current inspection (with items) or null when none has been recorded.</summary>
    Task<VehicleInspection?> GetByVehicleAsync(string vehicleId, CancellationToken cancellationToken = default);

    /// <summary>Tracked inspection (with items) for a replace, or null when none exists yet.</summary>
    Task<VehicleInspection?> GetByVehicleForUpdateAsync(string vehicleId, CancellationToken cancellationToken = default);

    void Add(VehicleInspection inspection);
}

/// <summary>Reads the recorded inspection for a vehicle; a missing record is a plain 404, not an error.</summary>
public sealed record GetVehicleInspectionQuery(string VehicleId) : IQuery<Result<VehicleInspectionDto>>;

public sealed class GetVehicleInspectionHandler(IVehicleInspectionRepository repository)
    : IQueryHandler<GetVehicleInspectionQuery, Result<VehicleInspectionDto>>
{
    public async Task<Result<VehicleInspectionDto>> HandleAsync(
        GetVehicleInspectionQuery query,
        CancellationToken cancellationToken = default)
    {
        var inspection = await repository.GetByVehicleAsync(query.VehicleId.Trim(), cancellationToken);
        return inspection is null
            ? Result.Failure<VehicleInspectionDto>(
                Error.NotFound("inspection.not_found", "No inspection has been recorded for this vehicle."))
            : Result.Success(VehicleInspectionMapping.ToDto(inspection));
    }
}

/// <summary>Records (or replaces) the current inspection for a vehicle.</summary>
public sealed record RecordVehicleInspectionCommand(
    string VehicleId,
    int? Score,
    string? InspectorName,
    DateOnly InspectedOn,
    string? Note,
    IReadOnlyList<InspectionItemInput> Items) : ICommand<Result<VehicleInspectionDto>>;

public sealed class RecordVehicleInspectionHandler(
    IVehicleInspectionRepository repository,
    IInventoryUnitOfWork unitOfWork,
    IClock clock) : ICommandHandler<RecordVehicleInspectionCommand, Result<VehicleInspectionDto>>
{
    public async Task<Result<VehicleInspectionDto>> HandleAsync(
        RecordVehicleInspectionCommand command,
        CancellationToken cancellationToken = default)
    {
        var vehicleId = command.VehicleId.Trim();
        var inspection = await repository.GetByVehicleForUpdateAsync(vehicleId, cancellationToken);
        if (inspection is null)
        {
            var created = VehicleInspection.Create(
                vehicleId,
                command.Score,
                command.InspectorName,
                command.InspectedOn,
                command.Note,
                command.Items,
                clock);

            if (created.IsFailure)
            {
                return Result.Failure<VehicleInspectionDto>(created.Error);
            }

            inspection = created.Value;
            repository.Add(inspection);
        }
        else
        {
            var updated = inspection.Update(
                command.Score,
                command.InspectorName,
                command.InspectedOn,
                command.Note,
                command.Items,
                clock);

            if (updated.IsFailure)
            {
                return Result.Failure<VehicleInspectionDto>(updated.Error);
            }
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success(VehicleInspectionMapping.ToDto(inspection));
    }
}

internal static class VehicleInspectionMapping
{
    public static VehicleInspectionDto ToDto(VehicleInspection inspection)
    {
        var items = inspection.Items
            .OrderBy(item => InspectionChecklist.IndexOf(item.Code))
            .Select(item => new InspectionItemDto(item.Code, item.Status.ToString(), item.Detail))
            .ToArray();

        return new VehicleInspectionDto(
            inspection.VehicleId,
            inspection.Score,
            inspection.InspectorName,
            inspection.InspectedOn,
            inspection.UpdatedAt,
            inspection.Note,
            items);
    }
}
