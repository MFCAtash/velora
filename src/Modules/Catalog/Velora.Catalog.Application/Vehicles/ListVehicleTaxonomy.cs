using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Brands;

namespace Velora.Catalog.Application.Vehicles;

public sealed record ListVehicleModelsQuery(string? BrandSlug = null, string? Lang = null)
    : IQuery<IReadOnlyList<VehicleModelDto>>;

public sealed class ListVehicleModelsHandler(IVehicleTaxonomyRepository repository)
    : IQueryHandler<ListVehicleModelsQuery, IReadOnlyList<VehicleModelDto>>
{
    public Task<IReadOnlyList<VehicleModelDto>> HandleAsync(
        ListVehicleModelsQuery query,
        CancellationToken cancellationToken = default) =>
        repository.ListModelsAsync(query.BrandSlug, query.Lang, cancellationToken);
}

/// <summary>Models of one brand; 404 when the brand slug does not exist (B-01).</summary>
public sealed record ListBrandModelsQuery(string BrandSlug, string? Lang = null)
    : IQuery<Result<IReadOnlyList<VehicleModelDto>>>;

public sealed class ListBrandModelsHandler(
    IBrandRepository brands,
    IVehicleTaxonomyRepository taxonomy)
    : IQueryHandler<ListBrandModelsQuery, Result<IReadOnlyList<VehicleModelDto>>>
{
    public async Task<Result<IReadOnlyList<VehicleModelDto>>> HandleAsync(
        ListBrandModelsQuery query,
        CancellationToken cancellationToken = default)
    {
        if (!await brands.SlugExistsAsync(query.BrandSlug, cancellationToken: cancellationToken))
        {
            return Result.Failure<IReadOnlyList<VehicleModelDto>>(
                Error.NotFound("brand.not_found", "Brand was not found."));
        }

        return Result.Success(await taxonomy.ListModelsAsync(query.BrandSlug, query.Lang, cancellationToken));
    }
}

public sealed record ListVehicleTrimsQuery(
    string? BrandSlug = null,
    string? ModelSlug = null,
    int? Year = null,
    string? Lang = null) : IQuery<IReadOnlyList<VehicleTrimDto>>;

public sealed class ListVehicleTrimsHandler(IVehicleTaxonomyRepository repository)
    : IQueryHandler<ListVehicleTrimsQuery, IReadOnlyList<VehicleTrimDto>>
{
    public Task<IReadOnlyList<VehicleTrimDto>> HandleAsync(
        ListVehicleTrimsQuery query,
        CancellationToken cancellationToken = default) =>
        repository.ListTrimsAsync(query.BrandSlug, query.ModelSlug, query.Year, query.Lang, cancellationToken);
}

public sealed record ListVehicleFacetsQuery : IQuery<VehicleFacetsDto>;

public sealed class ListVehicleFacetsHandler(IVehicleRepository repository)
    : IQueryHandler<ListVehicleFacetsQuery, VehicleFacetsDto>
{
    public Task<VehicleFacetsDto> HandleAsync(
        ListVehicleFacetsQuery query,
        CancellationToken cancellationToken = default) => repository.GetFacetsAsync(cancellationToken);
}
