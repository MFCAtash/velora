namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Contributes logical public routes owned by other modules (for example published editorial
/// articles and the opt-in offline pack) to the Catalog sitemap endpoint (B-08). Catalog does
/// not reference Content; the host overrides the empty default with a read-only source.
/// Paths are root-relative, start with '/' and never include locale prefixes.
/// </summary>
public interface IPublicRouteSitemapSource
{
    /// <summary>Returns only publicly reachable logical paths, never drafts or staff routes.</summary>
    Task<IReadOnlyList<string>> GetPathsAsync(CancellationToken cancellationToken = default);
}

/// <summary>Empty default used when no other module contributes public routes.</summary>
public sealed class NullPublicRouteSitemapSource : IPublicRouteSitemapSource
{
    public Task<IReadOnlyList<string>> GetPathsAsync(CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<string>>([]);
}
