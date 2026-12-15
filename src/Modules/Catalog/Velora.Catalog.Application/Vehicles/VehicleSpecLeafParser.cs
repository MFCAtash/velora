using System.Text.Json;

namespace Velora.Catalog.Application.Vehicles;

/// <summary>Primitive kind of one flattened specification leaf (B-02).</summary>
public enum VehicleSpecLeafKind
{
    JsonNull,
    JsonString,
    JsonNumber,
    JsonBoolean,
}

/// <summary>One scalar leaf flattened from a sanitized vehicle JSON document.</summary>
public sealed record VehicleSpecLeaf(string Code, string Group, VehicleSpecLeafKind Kind, JsonElement Value);

/// <summary>
/// Flattens the object sections of <c>vehicles.specs</c> into dotted leaf codes (B-02).
/// Top-level sections that are identity, a separate entity, or already vehicle columns are
/// excluded; arrays are skipped entirely (features/colors are B-03). Null leaves are returned
/// so callers can create definitions for them without creating values.
/// </summary>
public static class VehicleSpecLeafParser
{
    private static readonly HashSet<string> ExcludedTopLevelSections = new(StringComparer.OrdinalIgnoreCase)
    {
        "vehicle_id",
        "brand",
        "model",
        "generation",
        "trim",
        "model_year",
        "body_type",
        "fuel_type",
        "transmission",
        "drivetrain",
        "media",
        "availability",
        "provenance",
    };

    public static IReadOnlyList<VehicleSpecLeaf> Flatten(string? specsJson)
    {
        if (string.IsNullOrWhiteSpace(specsJson))
        {
            return [];
        }

        using var document = JsonDocument.Parse(specsJson);
        if (document.RootElement.ValueKind != JsonValueKind.Object)
        {
            return [];
        }

        var leaves = new List<VehicleSpecLeaf>();
        foreach (var section in document.RootElement.EnumerateObject())
        {
            if (ExcludedTopLevelSections.Contains(section.Name))
            {
                continue;
            }

            if (section.Value.ValueKind != JsonValueKind.Object)
            {
                continue;
            }

            FlattenObject(section.Name, section.Value, leaves);
        }

        return leaves;
    }

    private static void FlattenObject(string prefix, JsonElement element, List<VehicleSpecLeaf> leaves)
    {
        foreach (var property in element.EnumerateObject())
        {
            var code = $"{prefix}.{property.Name}";
            switch (property.Value.ValueKind)
            {
                case JsonValueKind.Object:
                    FlattenObject(code, property.Value, leaves);
                    break;
                case JsonValueKind.Array:
                    // Structured lists are modeled separately (B-03); never flattened into fake leaves.
                    break;
                case JsonValueKind.String:
                    leaves.Add(new VehicleSpecLeaf(code, GroupOf(code), VehicleSpecLeafKind.JsonString, property.Value.Clone()));
                    break;
                case JsonValueKind.Number:
                    leaves.Add(new VehicleSpecLeaf(code, GroupOf(code), VehicleSpecLeafKind.JsonNumber, property.Value.Clone()));
                    break;
                case JsonValueKind.True:
                case JsonValueKind.False:
                    leaves.Add(new VehicleSpecLeaf(code, GroupOf(code), VehicleSpecLeafKind.JsonBoolean, property.Value.Clone()));
                    break;
                case JsonValueKind.Null:
                    leaves.Add(new VehicleSpecLeaf(code, GroupOf(code), VehicleSpecLeafKind.JsonNull, property.Value.Clone()));
                    break;
                default:
                    break;
            }
        }
    }

    private static string GroupOf(string code)
    {
        var separator = code.IndexOf('.');
        return separator < 0 ? code : code[..separator];
    }
}
