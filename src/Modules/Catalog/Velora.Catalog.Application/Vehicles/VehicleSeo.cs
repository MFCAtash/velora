using System.Text.Json;
using System.Xml.Linq;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record SeoAlternateDto(string Lang, string Url);

public sealed record VehicleSeoDto(
    string VehicleId,
    string CanonicalUrl,
    JsonElement JsonLd,
    JsonElement BreadcrumbJsonLd,
    IReadOnlyList<SeoAlternateDto> Alternates);

/// <summary>
/// Builds honest SEO artifacts from catalog data (B-08): schema.org Vehicle JSON-LD without
/// price/VIN (Catalog owns neither, ADR-006), breadcrumbs and hreflang alternates.
/// </summary>
public sealed record GetVehicleSeoQuery(string VehicleId, string? Lang, string BaseUrl)
    : IQuery<Result<VehicleSeoDto>>;

public sealed class GetVehicleSeoHandler(IVehicleRepository vehicles)
    : IQueryHandler<GetVehicleSeoQuery, Result<VehicleSeoDto>>
{
    public async Task<Result<VehicleSeoDto>> HandleAsync(
        GetVehicleSeoQuery query,
        CancellationToken cancellationToken = default)
    {
        var vehicle = await vehicles.GetPublicByIdAsync(query.VehicleId, cancellationToken);
        if (vehicle is null)
        {
            return Result.Failure<VehicleSeoDto>(Error.NotFound("vehicle.not_found", "Vehicle was not found."));
        }

        var baseUrl = NormalizeBaseUrl(query.BaseUrl);
        var vehiclePath = $"/vehicles/{Uri.EscapeDataString(vehicle.Id)}";
        var lang = NormalizeLang(query.Lang);
        // Locale URL scheme (ADR-003): Persian at the root, English under `/en`.
        var languagePrefix = lang == "en" ? "/en" : string.Empty;
        var canonicalUrl = baseUrl + languagePrefix + vehiclePath;
        var title = VehicleTitle.Build(vehicle.BrandName, vehicle.ModelName, vehicle.TrimName);

        var images = vehicle.Media
            .Where(m => string.Equals(m.Type, "image", StringComparison.OrdinalIgnoreCase)
                && m.Status is MediaStatus.Referenced or MediaStatus.Processed)
            .Select(m => AbsoluteUrl(baseUrl, m.File))
            .ToList();

        var jsonLd = new Dictionary<string, object?>
        {
            ["@context"] = "https://schema.org",
            ["@type"] = "Vehicle",
            ["@id"] = canonicalUrl,
            ["name"] = title,
            ["brand"] = new Dictionary<string, object?> { ["@type"] = "Brand", ["name"] = vehicle.BrandName },
            ["model"] = vehicle.ModelName,
            ["vehicleConfiguration"] = vehicle.TrimName,
            ["bodyType"] = vehicle.BodyType,
            ["fuelType"] = vehicle.FuelType,
            ["driveWheelConfiguration"] = vehicle.Drivetrain,
            ["modelDate"] = vehicle.ModelYear.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["image"] = images,
            // Deliberately no offers/price and no VIN: Catalog owns neither (ADR-006).
        };

        var breadcrumb = new Dictionary<string, object?>
        {
            ["@context"] = "https://schema.org",
            ["@type"] = "BreadcrumbList",
            ["itemListElement"] = new object[]
            {
                BreadcrumbItem(1, "Home", baseUrl + (lang == "en" ? "/en" : "/")),
                BreadcrumbItem(2, "Catalog", baseUrl + (lang == "en" ? "/en/catalog" : "/catalog")),
                BreadcrumbItem(3, title, canonicalUrl),
            },
        };

        return Result.Success(new VehicleSeoDto(
            vehicle.Id,
            canonicalUrl,
            JsonSerializer.SerializeToElement(jsonLd),
            JsonSerializer.SerializeToElement(breadcrumb),
            [
                new SeoAlternateDto("en", baseUrl + "/en" + vehiclePath),
                new SeoAlternateDto("fa", baseUrl + vehiclePath),
                new SeoAlternateDto("x-default", baseUrl + vehiclePath),
            ]));
    }

    private static Dictionary<string, object?> BreadcrumbItem(int position, string name, string item) => new()
    {
        ["@type"] = "ListItem",
        ["position"] = position,
        ["name"] = name,
        ["item"] = item,
    };

    internal static string NormalizeBaseUrl(string? baseUrl)
    {
        var trimmed = (baseUrl ?? string.Empty).Trim().TrimEnd('/');
        return trimmed.Length == 0 ? "https://localhost" : trimmed;
    }

    internal static string NormalizeLang(string? lang) =>
        string.Equals(lang?.Trim(), "en", StringComparison.OrdinalIgnoreCase) ? "en" : "fa";

    private static string AbsoluteUrl(string baseUrl, string file) =>
        file.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
        || file.StartsWith("https://", StringComparison.OrdinalIgnoreCase)
            ? file
            : baseUrl + "/" + file.TrimStart('/');
}

/// <summary>XML sitemap over routes that actually exist in the web app (B-08).</summary>
public sealed record GetCatalogSitemapQuery(string? Lang, string BaseUrl) : IQuery<string>;

public sealed class GetCatalogSitemapHandler(
    IVehicleRepository vehicles,
    IPublicListingSitemapSource listingReferences,
    IPublicRouteSitemapSource publicRoutes)
    : IQueryHandler<GetCatalogSitemapQuery, string>
{
    public async Task<string> HandleAsync(
        GetCatalogSitemapQuery query,
        CancellationToken cancellationToken = default)
    {
        var baseUrl = GetVehicleSeoHandler.NormalizeBaseUrl(query.BaseUrl);
        var all = await vehicles.ListAllAsync(cancellationToken);
        var visible = all
            .Where(v => v.PublicationStatus != PublicationStatus.Archived)
            .OrderBy(v => v.BrandSlug, StringComparer.OrdinalIgnoreCase)
            .ThenBy(v => v.ModelSlug, StringComparer.OrdinalIgnoreCase)
            .ThenBy(v => v.Id, StringComparer.OrdinalIgnoreCase)
            .ToList();
        var listings = (await listingReferences.GetReferencesAsync(cancellationToken))
            .Where(reference => !string.IsNullOrWhiteSpace(reference))
            .OrderBy(reference => reference, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var paths = new List<string> { "/", "/catalog", "/about", "/compare" };
        paths.AddRange(visible.Select(v => $"/vehicles/{Uri.EscapeDataString(v.Id)}"));
        paths.AddRange(listings.Select(reference => $"/listings/{Uri.EscapeDataString(reference)}"));
        var contributed = await publicRoutes.GetPathsAsync(cancellationToken);
        foreach (var path in contributed
            .Where(path => !string.IsNullOrWhiteSpace(path) && path.StartsWith('/'))
            .Distinct(StringComparer.Ordinal))
        {
            if (!paths.Contains(path, StringComparer.Ordinal))
            {
                paths.Add(path);
            }
        }

        var document = new XDocument(
            new XDeclaration("1.0", "UTF-8", null),
            new XElement("urlset",
                new XAttribute(XNamespace.Xmlns + "xhtml", "http://www.w3.org/1999/xhtml"),
                paths.SelectMany(path => Urls(baseUrl, path))));

        return document.ToString();
    }

    private static IEnumerable<XElement> Urls(string baseUrl, string path)
    {
        var faUrl = path == "/" ? baseUrl + "/" : baseUrl + path;
        var enUrl = baseUrl + (path == "/" ? "/en" : "/en" + path);
        yield return Url(faUrl, faUrl, enUrl);
        yield return Url(enUrl, faUrl, enUrl);
    }

    private static XElement Url(string loc, string faUrl, string enUrl) => new(
        "url",
        new XElement("loc", loc),
        new XElement(XName.Get("link", "http://www.w3.org/1999/xhtml"),
            new XAttribute("rel", "alternate"),
            new XAttribute("hreflang", "en"),
            new XAttribute("href", enUrl)),
        new XElement(XName.Get("link", "http://www.w3.org/1999/xhtml"),
            new XAttribute("rel", "alternate"),
            new XAttribute("hreflang", "fa"),
            new XAttribute("href", faUrl)),
        new XElement(XName.Get("link", "http://www.w3.org/1999/xhtml"),
            new XAttribute("rel", "alternate"),
            new XAttribute("hreflang", "x-default"),
            new XAttribute("href", faUrl)));
}
