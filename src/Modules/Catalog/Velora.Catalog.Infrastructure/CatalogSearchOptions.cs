namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Catalog search tuning (ADR-005 scale envelope).
///
/// <see cref="CandidateCap"/> bounds how many matching rows a broad free-text query ranks before
/// the endpoint switches to a capped total; the default (500) is the measured envelope bound.
/// </summary>
public sealed class CatalogSearchOptions
{
    public const string SectionName = "Catalog:Search";

    public const int DefaultCandidateCap = 500;

    public int CandidateCap { get; set; } = DefaultCandidateCap;
}
