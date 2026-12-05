using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Application.Brands;

public interface IBrandRepository
{
    Task<Brand?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);

    Task<bool> SlugExistsAsync(string slug, Guid? excludingId = null, CancellationToken cancellationToken = default);

    Task<(IReadOnlyList<Brand> Items, long TotalCount)> ListAsync(
        int page,
        int pageSize,
        string? search,
        CancellationToken cancellationToken = default);

    void Add(Brand brand);
}
