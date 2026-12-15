using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Application.Vehicles;

public sealed record VehicleImportRowError(int Line, string VehicleId, string Message);

public sealed record ParsedVehicleImport(
    IReadOnlyList<VehicleSnapshot> Snapshots,
    IReadOnlyList<int> SnapshotLineNumbers,
    IReadOnlyList<VehicleImportRowError> Errors,
    int TotalRows);

/// <summary>
/// CSV parser + row validator for vehicle imports (B-07). Produces vehicle snapshots only;
/// brand existence, diffing and persistence live in the import service. A row with errors is
/// reported and never reaches the payload.
/// </summary>
public static class VehicleCsvParser
{
    public static readonly string[] RequiredHeaders =
    [
        "vehicle_id", "brand_slug", "brand_name", "model_slug", "model_name", "model_year",
    ];

    public static readonly string[] OptionalHeaders =
    [
        "generation", "generation_year_from", "trim_slug", "trim_name", "body_type", "fuel_type",
        "transmission", "drivetrain", "engine_description", "engine_displacement_cc", "power_hp",
        "torque_nm", "acceleration_0_100_s", "top_speed_kph", "availability_status", "location",
        "verification_status", "specs_json", "provenance_json",
    ];

    public static bool TryParse(string csvText, out ParsedVehicleImport? result, out string error)
    {
        result = null;
        error = string.Empty;

        var rows = SplitCsvRows(csvText);
        if (rows.Count == 0)
        {
            error = "CSV file is empty.";
            return false;
        }

        var header = rows[0];
        var headerIndex = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        for (var i = 0; i < header.Count; i++)
        {
            headerIndex[header[i].Trim().TrimStart('\uFEFF')] = i;
        }

        var missing = RequiredHeaders.Where(h => !headerIndex.ContainsKey(h)).ToList();
        if (missing.Count > 0)
        {
            error = $"Missing required columns: {string.Join(", ", missing)}.";
            return false;
        }

        var snapshots = new List<VehicleSnapshot>();
        var snapshotLineNumbers = new List<int>();
        var errors = new List<VehicleImportRowError>();
        var seenVehicleIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        string? Cell(Dictionary<string, string> row, string name) =>
            row.TryGetValue(name, out var value) && !string.IsNullOrWhiteSpace(value) ? value.Trim() : null;

        for (var r = 1; r < rows.Count; r++)
        {
            var cells = rows[r];
            var lineNumber = r + 1;
            if (cells.All(c => string.IsNullOrWhiteSpace(c)))
            {
                continue;
            }

            var row = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var (name, index) in headerIndex)
            {
                row[name] = index < cells.Count ? cells[index] : string.Empty;
            }

            var vehicleId = Cell(row, "vehicle_id") ?? string.Empty;
            var rowErrors = new List<string>();

            if (vehicleId.Length == 0)
            {
                rowErrors.Add("vehicle_id is required.");
            }
            else if (vehicleId.Length > Vehicle.VehicleIdMaxLength)
            {
                rowErrors.Add($"vehicle_id exceeds {Vehicle.VehicleIdMaxLength} characters.");
            }
            else if (!seenVehicleIds.Add(vehicleId))
            {
                rowErrors.Add($"Duplicate vehicle_id '{vehicleId}' in file.");
            }

            if (Cell(row, "brand_slug") is null) rowErrors.Add("brand_slug is required.");
            if (Cell(row, "brand_name") is null) rowErrors.Add("brand_name is required.");
            if (Cell(row, "model_slug") is null) rowErrors.Add("model_slug is required.");
            if (Cell(row, "model_name") is null) rowErrors.Add("model_name is required.");

            var modelYear = ParseInt(Cell(row, "model_year"), "model_year", rowErrors);
            var generationYearFrom = ParseInt(Cell(row, "generation_year_from"), "generation_year_from", rowErrors);
            var displacement = ParseInt(Cell(row, "engine_displacement_cc"), "engine_displacement_cc", rowErrors);
            var powerHp = ParseInt(Cell(row, "power_hp"), "power_hp", rowErrors);
            var torqueNm = ParseInt(Cell(row, "torque_nm"), "torque_nm", rowErrors);
            var topSpeed = ParseInt(Cell(row, "top_speed_kph"), "top_speed_kph", rowErrors);
            var acceleration = ParseDecimal(Cell(row, "acceleration_0_100_s"), "acceleration_0_100_s", rowErrors);

            string? specsJson = null;
            var specsText = Cell(row, "specs_json");
            if (specsText is not null)
            {
                if (!IsJsonObject(specsText))
                {
                    rowErrors.Add("specs_json must be a JSON object.");
                }
                else
                {
                    specsJson = SanitizeSpecs(specsText);
                }
            }

            string? provenanceJson = null;
            var provenanceText = Cell(row, "provenance_json");
            if (provenanceText is not null)
            {
                if (!IsJsonObject(provenanceText))
                {
                    rowErrors.Add("provenance_json must be a JSON object.");
                }
                else
                {
                    provenanceJson = provenanceText;
                }
            }

            if (rowErrors.Count > 0)
            {
                foreach (var message in rowErrors)
                {
                    errors.Add(new VehicleImportRowError(lineNumber, vehicleId, message));
                }

                continue;
            }

            var verificationStatus = Cell(row, "verification_status") ?? "Unverified";
            provenanceJson ??= BuildProvenance(verificationStatus);
            specsJson ??= BuildSpecsJson(row, vehicleId, modelYear!.Value, provenanceJson);

            snapshots.Add(new VehicleSnapshot(
                vehicleId,
                Cell(row, "brand_slug")!,
                Cell(row, "brand_name")!,
                Cell(row, "model_slug")!,
                Cell(row, "model_name")!,
                Cell(row, "generation"),
                generationYearFrom,
                Cell(row, "trim_slug"),
                Cell(row, "trim_name"),
                modelYear ?? 0,
                Cell(row, "body_type") ?? "Unknown",
                Cell(row, "fuel_type") ?? "Unknown",
                Cell(row, "transmission") ?? "Unknown",
                Cell(row, "drivetrain") ?? "Unknown",
                Cell(row, "engine_description"),
                displacement,
                powerHp,
                torqueNm,
                acceleration,
                topSpeed,
                Cell(row, "availability_status") ?? "OnRequest",
                Cell(row, "location"),
                specsJson,
                provenanceJson,
                verificationStatus,
                []));
            snapshotLineNumbers.Add(lineNumber);
        }

        result = new ParsedVehicleImport(
            snapshots,
            snapshotLineNumbers,
            errors,
            rows.Count - 1);
        return true;
    }

    private static string BuildProvenance(string verificationStatus) =>
        new JsonObject
        {
            ["verification_status"] = verificationStatus,
            ["source_name"] = "csv_import",
            ["source_url"] = null,
            ["verified_at"] = null,
            ["last_updated"] = null,
            ["notes"] = "Imported via CSV vehicle import (B-07); not verified against an official catalog.",
        }.ToJsonString();

    private static string BuildSpecsJson(
        Dictionary<string, string> row,
        string vehicleId,
        int modelYear,
        string provenanceJson)
    {
        string? Cell(string name) =>
            row.TryGetValue(name, out var value) && !string.IsNullOrWhiteSpace(value) ? value.Trim() : null;

        var specs = new JsonObject
        {
            ["vehicle_id"] = vehicleId,
            ["brand"] = new JsonObject { ["name"] = Cell("brand_name"), ["slug"] = Cell("brand_slug") },
            ["model"] = new JsonObject { ["name"] = Cell("model_name"), ["slug"] = Cell("model_slug") },
            ["generation"] = new JsonObject
            {
                ["name"] = Cell("generation"),
                ["year_from"] = ParseIntOrNull(Cell("generation_year_from")),
            },
            ["trim"] = new JsonObject { ["slug"] = Cell("trim_slug"), ["name"] = Cell("trim_name") },
            ["model_year"] = modelYear,
            ["body_type"] = Cell("body_type") ?? "Unknown",
            ["fuel_type"] = Cell("fuel_type") ?? "Unknown",
            ["transmission"] = Cell("transmission") ?? "Unknown",
            ["drivetrain"] = Cell("drivetrain") ?? "Unknown",
            ["features"] = new JsonArray(),
            ["options"] = new JsonArray(),
            ["packages"] = new JsonArray(),
            ["media"] = new JsonArray(),
            ["availability"] = new JsonObject { ["status"] = Cell("availability_status") ?? "OnRequest" },
        };

        if (Cell("engine_description") is not null || Cell("engine_displacement_cc") is not null)
        {
            specs["engine"] = new JsonObject
            {
                ["description"] = Cell("engine_description"),
                ["displacement_cc"] = ParseIntOrNull(Cell("engine_displacement_cc")),
            };
        }

        var performance = new JsonObject();
        if (Cell("power_hp") is not null) performance["power_hp"] = ParseIntOrNull(Cell("power_hp"));
        if (Cell("torque_nm") is not null) performance["torque_nm"] = ParseIntOrNull(Cell("torque_nm"));
        if (Cell("acceleration_0_100_s") is not null)
        {
            performance["acceleration_0_100_s"] = ParseDecimalOrNull(Cell("acceleration_0_100_s"));
        }

        if (Cell("top_speed_kph") is not null) performance["top_speed_kph"] = ParseIntOrNull(Cell("top_speed_kph"));
        if (performance.Count > 0)
        {
            specs["performance"] = performance;
        }

        specs["provenance"] = JsonNode.Parse(provenanceJson);
        return specs.ToJsonString();
    }

    private static bool IsJsonObject(string text)
    {
        try
        {
            using var document = JsonDocument.Parse(text);
            return document.RootElement.ValueKind == JsonValueKind.Object;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private static string SanitizeSpecs(string specsJson)
    {
        var node = JsonNode.Parse(specsJson)?.AsObject() ?? new JsonObject();
        node.Remove("market");
        node.Remove("price");
        node.Remove("pricing");
        node.Remove("listing");
        node.Remove("listings");
        node.Remove("vin");
        if (node.TryGetPropertyValue("availability", out var availability) && availability is JsonObject availabilityObject)
        {
            availabilityObject.Remove("vin");
        }

        return node.ToJsonString();
    }

    private static int? ParseInt(string? text, string column, List<string> errors)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        if (int.TryParse(text.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var value))
        {
            return value;
        }

        errors.Add($"{column} must be an integer.");
        return null;
    }

    private static decimal? ParseDecimal(string? text, string column, List<string> errors)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }

        if (decimal.TryParse(text.Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out var value))
        {
            return value;
        }

        errors.Add($"{column} must be a number.");
        return null;
    }

    private static int? ParseIntOrNull(string? text) =>
        text is not null && int.TryParse(text.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var value)
            ? value
            : null;

    private static decimal? ParseDecimalOrNull(string? text) =>
        text is not null && decimal.TryParse(text.Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out var value)
            ? value
            : null;

    /// <summary>Splits CSV text honoring quoted fields, escaped quotes and embedded newlines.</summary>
    internal static List<List<string>> SplitCsvRows(string text)
    {
        var rows = new List<List<string>>();
        var row = new List<string>();
        var field = new StringBuilder();
        var inQuotes = false;

        void EndField()
        {
            row.Add(field.ToString());
            field.Clear();
        }

        void EndRow()
        {
            EndField();
            rows.Add(row);
            row = [];
        }

        for (var i = 0; i < text.Length; i++)
        {
            var ch = text[i];
            if (inQuotes)
            {
                if (ch == '"')
                {
                    if (i + 1 < text.Length && text[i + 1] == '"')
                    {
                        field.Append('"');
                        i++;
                    }
                    else
                    {
                        inQuotes = false;
                    }
                }
                else
                {
                    field.Append(ch);
                }

                continue;
            }

            switch (ch)
            {
                case '"':
                    inQuotes = true;
                    break;
                case ',':
                    EndField();
                    break;
                case '\r':
                    if (i + 1 < text.Length && text[i + 1] == '\n')
                    {
                        i++;
                    }

                    EndRow();
                    break;
                case '\n':
                    EndRow();
                    break;
                default:
                    field.Append(ch);
                    break;
            }
        }

        if (field.Length > 0 || row.Count > 0)
        {
            EndRow();
        }

        return rows;
    }
}
