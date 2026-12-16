using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Vehicles;

public sealed record GetVehicleQuery(string Id) : IQuery<Result<VehicleDetailDto>>;

public sealed class GetVehicleHandler(IVehicleRepository repository)
    : IQueryHandler<GetVehicleQuery, Result<VehicleDetailDto>>
{
    public async Task<Result<VehicleDetailDto>> HandleAsync(
        GetVehicleQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await repository.GetPublicByIdAsync(query.Id, cancellationToken);
        return vehicle is null
            ? Result.Failure<VehicleDetailDto>(Error.NotFound("vehicle.not_found", $"Vehicle '{query.Id}' was not found."))
            : Result.Success(VehicleDtoMapper.ToDetail(vehicle));
    }
}

public sealed record GetVehicleBySlugQuery(string Slug) : IQuery<Result<VehicleDetailDto>>;

public sealed class GetVehicleBySlugHandler(IVehicleRepository repository)
    : IQueryHandler<GetVehicleBySlugQuery, Result<VehicleDetailDto>>
{
    public async Task<Result<VehicleDetailDto>> HandleAsync(
        GetVehicleBySlugQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await repository.GetPublicBySlugAsync(query.Slug, cancellationToken);
        return vehicle is null
            ? Result.Failure<VehicleDetailDto>(Error.NotFound("vehicle.not_found", $"Vehicle '{query.Slug}' was not found."))
            : Result.Success(VehicleDtoMapper.ToDetail(vehicle));
    }
}
