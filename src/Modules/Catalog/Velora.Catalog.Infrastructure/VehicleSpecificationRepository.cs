using Microsoft.EntityFrameworkCore;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

public sealed class VehicleSpecificationRepository(CatalogDbContext dbContext) : IVehicleSpecificationRepository
{
    public async Task<IReadOnlyList<VehicleSpecificationDto>> ListByTrimYearIdAsync(
        Guid trimYearId,
        CancellationToken cancellationToken = default)
    {
        var rows = await (
            from specification in dbContext.VehicleSpecifications.AsNoTracking()
            where specification.TrimYearId == trimYearId
                && specification.MarketCode == VehicleSpecification.MarketGlobal
            join definition in dbContext.SpecificationDefinitions.AsNoTracking()
                on specification.DefinitionId equals definition.Id
            orderby definition.SortOrder, definition.Group, definition.Code
            select new
            {
                definition.Code,
                definition.Group,
                specification.ValueType,
                specification.UnitCode,
                specification.NumericValue,
                specification.TextValue,
                specification.BooleanValue,
                specification.MarketCode,
                specification.SourceName,
                specification.SourceUrl,
                specification.VerificationStatus,
                specification.VerifiedAt,
            })
            .ToListAsync(cancellationToken);

        return rows
            .Select(row => new VehicleSpecificationDto(
                row.Code,
                row.Group,
                row.ValueType.ToString(),
                row.UnitCode,
                row.NumericValue,
                row.TextValue,
                row.BooleanValue,
                row.MarketCode,
                row.SourceName,
                row.SourceUrl,
                row.VerificationStatus.ToString(),
                row.VerifiedAt))
            .ToList();
    }
}
