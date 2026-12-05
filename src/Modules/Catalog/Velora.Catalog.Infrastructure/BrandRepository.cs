using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Brands;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Infrastructure;

public sealed class BrandRepository(CatalogDbContext dbContext) : IBrandRepository
{
    public Task<Brand?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default) =>
        dbContext.Brands
            .Include(x => x.Translations)
            .SingleOrDefaultAsync(x => x.Id == id && x.DeletedAt == null, cancellationToken);

    public Task<bool> SlugExistsAsync(
        string slug,
        Guid? excludingId = null,
        CancellationToken cancellationToken = default)
    {
        var slugResult = BrandSlug.Create(slug);
        if (slugResult.IsFailure)
        {
            return Task.FromResult(false);
        }

        var value = slugResult.Value;
        return dbContext.Brands.AnyAsync(
            x => x.Slug == value && x.DeletedAt == null && (excludingId == null || x.Id != excludingId),
            cancellationToken);
    }

    public async Task<(IReadOnlyList<Brand> Items, long TotalCount)> ListAsync(
        int page,
        int pageSize,
        string? search,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Brands
            .AsNoTracking()
            .Where(x => x.DeletedAt == null);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(x => EF.Functions.ILike(x.Name, pattern));
        }

        var total = await query.LongCountAsync(cancellationToken);
        var items = await query
            .OrderBy(x => x.Name)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, total);
    }

    public void Add(Brand brand) => dbContext.Brands.Add(brand);
}
