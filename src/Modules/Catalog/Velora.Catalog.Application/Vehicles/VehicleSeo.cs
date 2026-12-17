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
        var canonicalUrl = baseUrl + vehiclePath;
        var lang = NormalizeLang(query.Lang);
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
                BreadcrumbItem(1, "Home", baseUrl + "/"),
                BreadcrumbItem(2, "Catalog", baseUrl + "/catalog"),
                BreadcrumbItem(3, title, canonicalUrl),
            },
        };

        return Result.Success(new VehicleSeoDto(
            vehicle.Id,
            canonicalUrl,
            JsonSerializer.SerializeToElement(jsonLd),
            JsonSerializer.SerializeToElement(breadcrumb),
            [
                new SeoAlternateDto("en", $"{canonicalUrl}?lang=en"),
                new SeoAlternateDto("fa", $"{canonicalUrl}?lang=fa"),
                new SeoAlternateDto("x-default", $"{canonicalUrl}?lang={lang}"),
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
        string.Equals(lang?.Trim(), "fa", StringComparison.OrdinalIgnoreCase) ? "fa" : "en";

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
    IPublicListingSitemapSource listingReferences)
    : IQueryHandler<GetCatalogSitemapQuery, string>
{
    public async Task<string> HandleAsync(
        GetCatalogSitemapQuery query,
        CancellationToken cancellationToken = default)
    {
        var baseUrl = GetVehicleSeoHandler.NormalizeBaseUrl(query.BaseUrl);
        var lang = GetVehicleSeoHandler.NormalizeLang(query.Lang);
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

        var document = new XDocument(
            new XDeclaration("1.0", "UTF-8", null),
            new XElement("urlset",
                new XAttribute(XNamespace.Xmlns + "xhtml", "http://www.w3.org/1999/xhtml"),
                Url(baseUrl + "/", baseUrl, lang),
                Url(baseUrl + "/catalog", baseUrl, lang),
                Url(baseUrl + "/about", baseUrl, lang),
                visible.Select(v => Url($"{baseUrl}/vehicles/{Uri.EscapeDataString(v.Id)}", baseUrl, lang)),
                listings.Select(reference => Url($"{baseUrl}/listings/{Uri.EscapeDataString(reference)}", baseUrl, lang))));

        return document.ToString();
    }

    private static XElement Url(string loc, string baseUrl, string lang) => new(
        "url",
        new XElement("loc", loc),
        new XElement(XName.Get("link", "http://www.w3.org/1999/xhtml"),
            new XAttribute("rel", "alternate"),
            new XAttribute("hreflang", "en"),
            new XAttribute("href", $"{loc}?lang=en")),
        new XElement(XName.Get("link", "http://www.w3.org/1999/xhtml"),
            new XAttribute("rel", "alternate"),
            new XAttribute("hreflang", "fa"),
            new XAttribute("href", $"{loc}?lang=fa")),
        new XElement(XName.Get("link", "http://www.w3.org/1999/xhtml"),
            new XAttribute("rel", "alternate"),
            new XAttribute("hreflang", "x-default"),
            new XAttribute("href", $"{loc}?lang={lang}")));
}
