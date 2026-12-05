using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Application.Brands;

public sealed record GetBrandQuery(Guid Id) : IQuery<Result<BrandDto>>;

public sealed class GetBrandHandler(IBrandRepository repository)
    : IQueryHandler<GetBrandQuery, Result<BrandDto>>
{
    public async Task<Result<BrandDto>> HandleAsync(GetBrandQuery query, CancellationToken cancellationToken = default)
    {
        var brand = await repository.GetByIdAsync(query.Id, cancellationToken);
        return brand is null
            ? Result.Failure<BrandDto>(Error.NotFound("brand.not_found", "Brand was not found."))
            : Result.Success(BrandDto.FromDomain(brand));
    }
}
