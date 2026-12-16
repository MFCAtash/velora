using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Vehicles;

public sealed record ListVehicleFeaturesQuery(string VehicleId)
    : IQuery<Result<IReadOnlyList<VehicleFeatureDto>>>;

public sealed class ListVehicleFeaturesHandler(
    IVehicleRepository vehicles,
    IVehicleFeatureRepository features)
    : IQueryHandler<ListVehicleFeaturesQuery, Result<IReadOnlyList<VehicleFeatureDto>>>
{
    public async Task<Result<IReadOnlyList<VehicleFeatureDto>>> HandleAsync(
        ListVehicleFeaturesQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetPublicByIdAsync(query.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<IReadOnlyList<VehicleFeatureDto>>(
                Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        if (vehicle.TrimYearId is null)
        {
            return Result.Success<IReadOnlyList<VehicleFeatureDto>>([]);
        }

        return Result.Success(await features.ListByTrimYearIdAsync(
            vehicle.TrimYearId.Value, cancellationToken));
    }
}
