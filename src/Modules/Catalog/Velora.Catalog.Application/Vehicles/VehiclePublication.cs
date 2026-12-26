using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record GetVehiclePublicationChecklistQuery(string VehicleId)
    : IQuery<Result<VehiclePublicationChecklistDto>>;

public sealed class GetVehiclePublicationChecklistHandler(IVehiclePublicationRepository repository)
    : IQueryHandler<GetVehiclePublicationChecklistQuery, Result<VehiclePublicationChecklistDto>>
{
    public async Task<Result<VehiclePublicationChecklistDto>> HandleAsync(
        GetVehiclePublicationChecklistQuery query,
        CancellationToken cancellationToken = default)
    {
        var checklist = await repository.GetChecklistAsync(query.VehicleId, cancellationToken);
        return checklist is null
            ? Result.Failure<VehiclePublicationChecklistDto>(Error.NotFound("vehicle.not_found", "Vehicle was not found."))
            : Result.Success(checklist);
    }
}

public sealed record ListVehiclePublicationQueueQuery(int Page = 1, int PageSize = 50)
    : IQuery<PagedResult<VehiclePublicationQueueItemDto>>;

public sealed class ListVehiclePublicationQueueHandler(IVehiclePublicationRepository repository)
    : IQueryHandler<ListVehiclePublicationQueueQuery, PagedResult<VehiclePublicationQueueItemDto>>
{
    private const int MaxPageSize = 100;

    public Task<PagedResult<VehiclePublicationQueueItemDto>> HandleAsync(
        ListVehiclePublicationQueueQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, MaxPageSize);
        return repository.ListQueueAsync(page, pageSize, cancellationToken);
    }
}

public sealed record SubmitVehicleForReviewCommand(string VehicleId) : ICommand<Result>;

public sealed class SubmitVehicleForReviewHandler(
    IVehicleRepository vehicles,
    IUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<SubmitVehicleForReviewCommand, Result>
{
    public Task<Result> HandleAsync(
        SubmitVehicleForReviewCommand command,
        CancellationToken cancellationToken = default) =>
        VehiclePublicationCommands.ApplyAsync(
            vehicles, unitOfWork, command.VehicleId, vehicle => vehicle.SubmitForReview(clock), cancellationToken);
}

public sealed record PublishVehicleCommand(string VehicleId) : ICommand<Result>;

public sealed class PublishVehicleHandler(
    IVehicleRepository vehicles,
    IVehiclePublicationRepository publications,
    IUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<PublishVehicleCommand, Result>
{
    public async Task<Result> HandleAsync(
        PublishVehicleCommand command,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetByIdForUpdateAsync(command.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure(Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        if (vehicle.PublicationStatus != PublicationStatus.Published)
        {
            var checklist = await publications.GetChecklistAsync(command.VehicleId, cancellationToken);
            if (checklist is null || !checklist.CanPublish)
            {
                return Result.Failure(Error.Validation(
                    "vehicle.publication.checklist_failed",
                    "Vehicle does not satisfy the publication checklist blockers."));
            }
        }

        var result = vehicle.Publish(clock);
        if (result.IsFailure)
        {
            return result;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

public sealed record RejectVehicleCommand(string VehicleId) : ICommand<Result>;

public sealed class RejectVehicleHandler(
    IVehicleRepository vehicles,
    IUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<RejectVehicleCommand, Result>
{
    public Task<Result> HandleAsync(
        RejectVehicleCommand command,
        CancellationToken cancellationToken = default) =>
        VehiclePublicationCommands.ApplyAsync(
            vehicles, unitOfWork, command.VehicleId, vehicle => vehicle.Reject(clock), cancellationToken);
}

public sealed record ScheduleVehiclePublishCommand(string VehicleId, DateTimeOffset ScheduledAt) : ICommand<Result>;

public sealed class ScheduleVehiclePublishHandler(
    IVehicleRepository vehicles,
    IVehiclePublicationRepository publications,
    IUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<ScheduleVehiclePublishCommand, Result>
{
    public async Task<Result> HandleAsync(
        ScheduleVehiclePublishCommand command,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetByIdForUpdateAsync(command.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure(Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        if (command.ScheduledAt.ToUniversalTime() <= clock.UtcNow)
        {
            return Result.Failure(Error.Validation(
                "vehicle.publication.schedule_in_future",
                "Scheduled publication time must be in the future."));
        }

        if (vehicle.PublicationStatus == PublicationStatus.InReview)
        {
            var checklist = await publications.GetChecklistAsync(command.VehicleId, cancellationToken);
            if (checklist is null || !checklist.CanPublish)
            {
                return Result.Failure(Error.Validation(
                    "vehicle.publication.checklist_failed",
                    "Vehicle does not satisfy the publication checklist blockers."));
            }
        }

        var result = vehicle.SchedulePublish(command.ScheduledAt, clock);
        if (result.IsFailure)
        {
            return result;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

public sealed record CancelScheduledVehiclePublishCommand(string VehicleId) : ICommand<Result>;

public sealed class CancelScheduledVehiclePublishHandler(
    IVehicleRepository vehicles,
    IUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<CancelScheduledVehiclePublishCommand, Result>
{
    public async Task<Result> HandleAsync(
        CancelScheduledVehiclePublishCommand command,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetByIdForUpdateAsync(command.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure(Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        var result = vehicle.CancelScheduledPublish(clock);
        if (result.IsFailure)
        {
            return result;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}

/// <summary>Strong ETag for a vehicle's optimistic concurrency version (F5B).</summary>
public static class VehicleConcurrency
{
    public static string ETag(Vehicle vehicle) => $"\"vehicle-{vehicle.Id}-{vehicle.Version}\"";
}

public sealed record ArchiveVehicleCommand(string VehicleId) : ICommand<Result>;

public sealed class ArchiveVehicleHandler(
    IVehicleRepository vehicles,
    IUnitOfWork unitOfWork,
    IClock clock)
    : ICommandHandler<ArchiveVehicleCommand, Result>
{
    public Task<Result> HandleAsync(
        ArchiveVehicleCommand command,
        CancellationToken cancellationToken = default) =>
        VehiclePublicationCommands.ApplyAsync(
            vehicles, unitOfWork, command.VehicleId, vehicle => vehicle.Archive(clock), cancellationToken);
}

internal static class VehiclePublicationCommands
{
    public static async Task<Result> ApplyAsync(
        IVehicleRepository vehicles,
        IUnitOfWork unitOfWork,
        string vehicleId,
        Func<Vehicle, Result> transition,
        CancellationToken cancellationToken)
    {
        var vehicle = await vehicles.GetByIdForUpdateAsync(vehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure(Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        var result = transition(vehicle);
        if (result.IsFailure)
        {
            return result;
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }
}
