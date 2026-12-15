using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleFeatureRepository(CatalogDbContext dbContext) : IVehicleFeatureRepository
{
    public async Task<IReadOnlyList<VehicleFeatureDto>> ListByTrimYearIdAsync(
        Guid trimYearId,
        CancellationToken cancellationToken = default)
    {
        var assignments = await (
            from assignment in dbContext.TrimYearFeatures.AsNoTracking()
            where assignment.TrimYearId == trimYearId
            join definition in dbContext.FeatureDefinitions.AsNoTracking()
                on assignment.FeatureDefinitionId equals definition.Id
            select new
            {
                DefinitionId = definition.Id,
                definition.Code,
                definition.Name,
                assignment.Kind,
                assignment.SourceName,
                assignment.SourceUrl,
                assignment.VerificationStatus,
                assignment.VerifiedAt,
            })
            .ToListAsync(cancellationToken);

        if (assignments.Count == 0)
        {
            return [];
        }

        var definitionIds = assignments.Select(row => row.DefinitionId).Distinct().ToArray();
        var categoryRows = await (
            from link in dbContext.FeatureCategoryAssignments.AsNoTracking()
            where definitionIds.Contains(link.FeatureDefinitionId)
            join category in dbContext.FeatureCategories.AsNoTracking()
                on link.CategoryId equals category.Id
            orderby link.FeatureDefinitionId, category.SortOrder, category.Code
            select new { link.FeatureDefinitionId, category.Code })
            .ToListAsync(cancellationToken);

        var categoriesByDefinition = categoryRows
            .GroupBy(row => row.FeatureDefinitionId)
            .ToDictionary(
                group => group.Key,
                group => (IReadOnlyList<string>)group.Select(row => row.Code).ToList());

        return assignments
            .OrderBy(row => KindRank(row.Kind))
            .ThenBy(row => row.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(row => row.Code, StringComparer.OrdinalIgnoreCase)
            .Select(row => new VehicleFeatureDto(
                row.Code,
                row.Name,
                row.Kind.ToString(),
                categoriesByDefinition.TryGetValue(row.DefinitionId, out var categories)
                    ? categories
                    : [],
                row.SourceName,
                row.SourceUrl,
                row.VerificationStatus.ToString(),
                row.VerifiedAt))
            .ToList();
    }

    private static int KindRank(FeatureKind kind) => kind switch
    {
        FeatureKind.Standard => 0,
        FeatureKind.Option => 1,
        FeatureKind.Package => 2,
        _ => 100,
    };
}
