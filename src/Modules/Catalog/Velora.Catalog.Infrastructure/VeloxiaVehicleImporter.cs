using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Idempotent VELOXIA importer (P1). Reads <c>data/seed/vehicles.sample.json</c>
/// and upserts by <c>vehicle_id</c>. Running twice does not duplicate rows.
///
/// ADR-006 hard rule: NO price, NO listing, NO VIN is imported into Catalog.
/// Reference <c>market.*</c> price and <c>availability.vin</c> are stripped;
/// pricing/listing belong to Commerce, stock/VIN to Inventory.
/// </summary>
public static class VeloxiaVehicleImporter
{
    private const string SeedRelativePath = "data/seed/vehicles.sample.json";

    public static async Task<int> ImportAsync(
        CatalogDbContext dbContext,
        IClock clock,
        string? seedPath = null,
        CancellationToken cancellationToken = default)
    {
        var path = seedPath ?? ResolveSeedPath();
        if (path is null || !File.Exists(path))
        {
            return 0;
        }

        await using var stream = File.OpenRead(path);
        using var document = await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);
        if (document.RootElement.ValueKind != JsonValueKind.Array)
        {
            return 0;
        }

        var snapshots = new List<VehicleSnapshot>();
        foreach (var element in document.RootElement.EnumerateArray())
        {
            var vehicleElement = element.TryGetProperty("vehicle", out var inner) ? inner : element;
            var snapshot = Map(vehicleElement);
            if (snapshot is not null)
            {
                snapshots.Add(snapshot);
            }
        }

        var taxonomy = await VehicleTaxonomyResolver.CreateAsync(dbContext, clock, cancellationToken);
        var specificationItems = new List<VehicleSpecImportItem>();

        var imported = 0;
        foreach (var snapshot in snapshots)
        {
            var trimYearId = taxonomy.Resolve(snapshot);

            var existing = await dbContext.Vehicles
                .Include(v => v.Media)
                .FirstOrDefaultAsync(v => v.Id == snapshot.VehicleId, cancellationToken);

            if (existing is null)
            {
                var created = Vehicle.Create(snapshot, clock);
                if (created.IsFailure)
                {
                    continue;
                }

                created.Value.AssignTaxonomy(trimYearId, clock);
                dbContext.Vehicles.Add(created.Value);
            }
            else
            {
                // Media already loaded via Include; Apply clears + re-adds transactionally.
                existing.Apply(snapshot, clock);
                if (trimYearId is not null)
                {
                    existing.AssignTaxonomy(trimYearId, clock);
                }
            }

            if (trimYearId is not null)
            {
                specificationItems.Add(new VehicleSpecImportItem(snapshot, trimYearId.Value));
            }

            imported++;
        }

        await VehicleSpecificationSync.SyncAsync(dbContext, specificationItems, clock, cancellationToken);
        await VehicleFeatureSync.SyncAsync(dbContext, specificationItems, clock, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
        return imported;
    }

    private static VehicleSnapshot? Map(JsonElement v)
    {
        var vehicleId = GetString(v, "vehicle_id");
        if (string.IsNullOrWhiteSpace(vehicleId))
        {
            return null;
        }

        var brand = v.TryGetProperty("brand", out var b) ? b : default;
        var model = v.TryGetProperty("model", out var m) ? m : default;
        var generation = v.TryGetProperty("generation", out var g) ? g : default;
        var trim = v.TryGetProperty("trim", out var t) ? t : default;
        var engine = v.TryGetProperty("engine", out var e) ? e : default;
        var performance = v.TryGetProperty("performance", out var p) ? p : default;
        var availability = v.TryGetProperty("availability", out var a) ? a : default;
        var provenance = v.TryGetProperty("provenance", out var prov) ? prov : default;

        var media = new List<VehicleMedia>();
        if (v.TryGetProperty("media", out var mediaArray) && mediaArray.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in mediaArray.EnumerateArray())
            {
                var file = GetString(item, "file");
                if (string.IsNullOrWhiteSpace(file))
                {
                    continue;
                }

                media.Add(new VehicleMedia(
                    vehicleId,
                    GetString(item, "type") ?? "image",
                    GetString(item, "angle"),
                    file,
                    GetString(item, "alt") ?? vehicleId,
                    GetString(item, "credit"),
                    GetString(item, "license"),
                    GetString(item, "source_url"),
                    GetBool(item, "verified"),
                    GetString(item, "verified_by")));
            }
        }

        return new VehicleSnapshot(
            vehicleId,
            GetString(brand, "slug") ?? Slugify(GetString(brand, "name") ?? "unknown"),
            GetString(brand, "name") ?? "Unknown",
            GetString(model, "slug") ?? Slugify(GetString(model, "name") ?? vehicleId),
            GetString(model, "name") ?? vehicleId,
            GetString(generation, "name"),
            GetInt(generation, "year_from"),
            GetString(trim, "slug"),
            GetString(trim, "name"),
            GetInt(v, "model_year") ?? 2026,
            GetString(v, "body_type") ?? "Unknown",
            GetString(v, "fuel_type") ?? "Unknown",
            GetString(v, "transmission") ?? "Unknown",
            GetString(v, "drivetrain") ?? "Unknown",
            GetString(engine, "description"),
            GetInt(engine, "displacement_cc"),
            GetInt(performance, "power_hp"),
            GetInt(performance, "torque_nm"),
            GetDecimal(performance, "acceleration_0_100_s"),
            GetInt(performance, "top_speed_kph"),
            GetString(availability, "status") ?? "OnRequest",
            GetString(availability, "location"),
            SanitizeSpecs(v).ToJsonString(),
            provenance.ValueKind == JsonValueKind.Object ? provenance.GetRawText() : "{}",
            GetString(provenance, "verification_status") ?? "Unverified",
            media);
    }

    /// <summary>Copy the vehicle object and remove anything price/listing/VIN related (ADR-006).</summary>
    private static JsonObject SanitizeSpecs(JsonElement v)
    {
        var node = JsonNode.Parse(v.GetRawText())?.AsObject() ?? new JsonObject();

        // No price/listing in Catalog.
        node.Remove("market");
        node.Remove("price");
        node.Remove("pricing");
        node.Remove("listing");
        node.Remove("listings");
        node.Remove("vin");

        if (node.TryGetPropertyValue("availability", out var availabilityNode) && availabilityNode is JsonObject availabilityObj)
        {
            availabilityObj.Remove("vin");
        }

        return node;
    }

    private static string? GetString(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;

    private static int? GetInt(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.Number
        && value.TryGetInt32(out var number)
            ? number
            : null;

    private static decimal? GetDecimal(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.Number
        && value.TryGetDecimal(out var number)
            ? number
            : null;

    private static bool GetBool(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(name, out var value)
        && value.ValueKind == JsonValueKind.True;

    private static string Slugify(string value)
    {
        var lowered = value.Trim().ToLowerInvariant();
        var chars = lowered.Select(c => char.IsLetterOrDigit(c) ? c : '-').ToArray();
        var slug = new string(chars);
        while (slug.Contains("--", StringComparison.Ordinal))
        {
            slug = slug.Replace("--", "-", StringComparison.Ordinal);
        }

        return slug.Trim('-');
    }

    private static string? ResolveSeedPath()
    {
        var directory = new DirectoryInfo(Directory.GetCurrentDirectory());
        while (directory is not null)
        {
            var candidate = Path.Combine(directory.FullName, SeedRelativePath);
            if (File.Exists(candidate))
            {
                return candidate;
            }

            directory = directory.Parent;
        }

        return null;
    }
}
