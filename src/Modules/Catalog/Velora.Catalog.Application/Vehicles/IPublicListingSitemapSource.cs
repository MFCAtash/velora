namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Contributes public listing references (for example <c>lst_bmw-m5-g90-2026</c>) to the
/// Catalog sitemap endpoint (B-08). Catalog does not reference Commerce; the host overrides
/// the empty default with a read-only Commerce-backed source.
/// </summary>
public interface IPublicListingSitemapSource
{
    /// <summary>Returns only publicly visible listing references (active/reference), never drafts.</summary>
    Task<IReadOnlyList<string>> GetReferencesAsync(CancellationToken cancellationToken = default);
}

/// <summary>Empty default used when Commerce is not composed with Catalog.</summary>
public sealed class NullPublicListingSitemapSource : IPublicListingSitemapSource
{
    public Task<IReadOnlyList<string>> GetReferencesAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<string>>([]);
}
