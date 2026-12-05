using Velora.BuildingBlocks.Application;

namespace Velora.Catalog.Application.Brands;

public sealed record ListBrandsQuery(int Page = 1, int PageSize = 20, string? Search = null)
    : IQuery<PagedResult<BrandDto>>;

public sealed class ListBrandsHandler(IBrandRepository repository)
    : IQueryHandler<ListBrandsQuery, PagedResult<BrandDto>>
{
    private const int MaxPageSize = 100;

    public async Task<PagedResult<BrandDto>> HandleAsync(
        ListBrandsQuery query,
        CancellationToken cancellationToken = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, MaxPageSize);
        var (items, total) = await repository.ListAsync(page, pageSize, query.Search, cancellationToken);

        return new PagedResult<BrandDto>(
            items.Select(BrandDto.FromDomain).ToList(),
            page,
            pageSize,
            total);
    }
}
