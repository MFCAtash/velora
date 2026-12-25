namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Controls what the anonymous catalog read path may expose (ADR-027).
///
/// Archived vehicles are always hidden. When <see cref="RequirePublishedForPublicReads"/> is on,
/// only <c>Published</c> vehicles are visible to the public list/search/suggestions/detail/facets
/// and sitemap. Production uses the safe default; Development overrides it so the sample seed
/// stays browsable before real publication data exists.
/// </summary>
public sealed class CatalogVisibilityOptions
{
    public const string SectionName = "Catalog:Visibility";

    public bool RequirePublishedForPublicReads { get; set; } = true;
}
