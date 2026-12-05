using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Brands;

namespace Velora.Catalog.Infrastructure;

public static class CatalogSeeder
{
    public static async Task SeedAsync(
        CatalogDbContext dbContext,
        IClock clock,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Brands.AnyAsync(cancellationToken))
        {
            return;
        }

        var seeds = new (string Name, string Slug)[]
        {
            ("BMW", "bmw"),
            ("Mercedes-Benz", "mercedes-benz"),
            ("Audi", "audi")
        };

        foreach (var (name, slug) in seeds)
        {
            var result = Brand.Create(name, slug, null, clock);
            if (result.IsFailure)
            {
                continue;
            }

            var brand = result.Value;
            brand.Publish(clock);
            dbContext.Brands.Add(brand);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
