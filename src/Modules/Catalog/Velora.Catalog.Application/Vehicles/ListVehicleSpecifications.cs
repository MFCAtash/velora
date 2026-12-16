using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Vehicles;

public sealed record ListVehicleSpecificationsQuery(string VehicleId)
    : IQuery<Result<IReadOnlyList<VehicleSpecificationDto>>>;

public sealed class ListVehicleSpecificationsHandler(
    IVehicleRepository vehicles,
    IVehicleSpecificationRepository specifications)
    : IQueryHandler<ListVehicleSpecificationsQuery, Result<IReadOnlyList<VehicleSpecificationDto>>>
{
    public async Task<Result<IReadOnlyList<VehicleSpecificationDto>>> HandleAsync(
        ListVehicleSpecificationsQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetPublicByIdAsync(query.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<IReadOnlyList<VehicleSpecificationDto>>(
                Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        if (vehicle.TrimYearId is null)
        {
            return Result.Success<IReadOnlyList<VehicleSpecificationDto>>([]);
        }

        return Result.Success(await specifications.ListByTrimYearIdAsync(
            vehicle.TrimYearId.Value, cancellationToken));
    }
}
