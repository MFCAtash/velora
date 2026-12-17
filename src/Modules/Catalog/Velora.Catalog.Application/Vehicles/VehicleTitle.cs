namespace Velora.Catalog.Application.Vehicles;

/// <summary>
/// Builds display/SEO titles from catalog name parts. Empty parts are dropped and a part
/// already contained in the accumulated title is skipped, so model "M5" + trim "M5" does
/// not become "BMW M5 M5" (matches the web `vehicleTitle` helper).
/// </summary>
public static class VehicleTitle
{
    public static string Build(string? brandName, string? modelName, string? trimName)
    {
        var title = string.Empty;
        foreach (var raw in new[] { brandName, modelName, trimName })
        {
            var part = raw?.Trim();
            if (string.IsNullOrEmpty(part)) continue;
            if (title.Contains(part, StringComparison.OrdinalIgnoreCase)) continue;
            title = title.Length == 0 ? part : $"{title} {part}";
        }

        return title;
    }
}
