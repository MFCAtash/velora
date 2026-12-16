namespace Velora.Catalog.Infrastructure.Search;

/// <summary>
/// Catalog-local search read model (ADR-016/ADR-032). One row per vehicle, keyed by the stable
/// <c>vehicle_id</c>; the text is a normalized projection of public catalog fields plus brand
/// aliases. The row carries no price, listing, VIN or inventory data.
/// </summary>
public sealed class VehicleSearchDocument
{
    public string VehicleId { get; set; } = string.Empty;

    public string SearchText { get; set; } = string.Empty;

    public DateTimeOffset UpdatedAt { get; set; }
}
