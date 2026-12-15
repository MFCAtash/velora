using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>One resolved vehicle snapshot waiting for typed-specification synchronization (B-02).</summary>
internal sealed record VehicleSpecImportItem(VehicleSnapshot Snapshot, Guid TrimYearId);

/// <summary>
/// Synchronizes typed specifications from vehicle snapshots (B-02). Definitions are created for
/// every flattened leaf (including nulls), value types are determined from the whole import batch,
/// and each touched trim-year's GLOBAL specification set is upserted/pruned to match the snapshot.
/// The raw <c>vehicles.specs</c> JSON stays as the transport/projection; this sync is the
/// importer's path into the typed tables. The migration backfills existing rows with the same rules.
/// </summary>
internal static class VehicleSpecificationSync
{
    private sealed record PendingSpecification(
        Guid TrimYearId,
        Guid DefinitionId,
        SpecificationValueType ValueType,
        decimal? NumericValue,
        string? TextValue,
        bool? BooleanValue,
        string? UnitCode,
        string? SourceName,
        string? SourceUrl,
        SpecificationVerificationStatus VerificationStatus,
        DateTimeOffset? VerifiedAt);

    private sealed record SpecSource(
        string? SourceName,
        string? SourceUrl,
        SpecificationVerificationStatus VerificationStatus,
        DateTimeOffset? VerifiedAt);

    public static async Task SyncAsync(
        CatalogDbContext dbContext,
        IReadOnlyList<VehicleSpecImportItem> items,
        IClock clock,
        CancellationToken cancellationToken = default)
    {
        if (items.Count == 0)
        {
            return;
        }

        var flattenedByItem = items
            .Select(item => (Item: item, Leaves: VehicleSpecLeafParser.Flatten(item.Snapshot.SpecsJson)))
            .ToList();

        var valueTypes = DetermineValueTypes(flattenedByItem.SelectMany(x => x.Leaves));
        var definitions = await EnsureDefinitionsAsync(dbContext, valueTypes, clock, cancellationToken);

        var desired = new Dictionary<(Guid TrimYearId, Guid DefinitionId), PendingSpecification>();
        foreach (var (item, leaves) in flattenedByItem)
        {
            var source = ParseSource(item.Snapshot);
            foreach (var leaf in leaves)
            {
                if (leaf.Kind == VehicleSpecLeafKind.JsonNull)
                {
                    continue;
                }

                var code = leaf.Code.Trim().ToLowerInvariant();
                if (!definitions.TryGetValue(code, out var definition)
                    || !valueTypes.TryGetValue(code, out var valueType)
                    || !TryConvert(leaf, valueType, out var numericValue, out var textValue, out var booleanValue))
                {
                    continue;
                }

                desired[(item.TrimYearId, definition.Id)] = new PendingSpecification(
                    item.TrimYearId,
                    definition.Id,
                    valueType,
                    numericValue,
                    textValue,
                    booleanValue,
                    definition.UnitCode,
                    source.SourceName,
                    source.SourceUrl,
                    source.VerificationStatus,
                    source.VerifiedAt);
            }
        }

        var touchedTrimYears = items.Select(item => item.TrimYearId).Distinct().ToArray();
        var existingRows = await dbContext.VehicleSpecifications
            .Where(row => touchedTrimYears.Contains(row.TrimYearId)
                && row.MarketCode == VehicleSpecification.MarketGlobal)
            .ToListAsync(cancellationToken);
        var existingByKey = existingRows.ToDictionary(
            row => (row.TrimYearId, row.DefinitionId));

        foreach (var row in existingRows)
        {
            if (!desired.ContainsKey((row.TrimYearId, row.DefinitionId)))
            {
                dbContext.VehicleSpecifications.Remove(row);
            }
        }

        foreach (var pending in desired.Values)
        {
            if (existingByKey.TryGetValue((pending.TrimYearId, pending.DefinitionId), out var existing))
            {
                var applied = existing.Apply(
                    pending.ValueType,
                    VehicleSpecification.MarketGlobal,
                    pending.NumericValue,
                    pending.TextValue,
                    pending.BooleanValue,
                    pending.UnitCode,
                    pending.SourceName,
                    pending.SourceUrl,
                    pending.VerificationStatus,
                    pending.VerifiedAt,
                    clock);
                if (applied.IsFailure)
                {
                    throw new InvalidOperationException(
                        $"Could not sync specification '{pending.DefinitionId}' for trim-year '{pending.TrimYearId}': {applied.Error.Message}");
                }
            }
            else
            {
                var created = VehicleSpecification.Create(
                    pending.TrimYearId,
                    pending.DefinitionId,
                    pending.ValueType,
                    VehicleSpecification.MarketGlobal,
                    pending.NumericValue,
                    pending.TextValue,
                    pending.BooleanValue,
                    pending.UnitCode,
                    pending.SourceName,
                    pending.SourceUrl,
                    pending.VerificationStatus,
                    pending.VerifiedAt,
                    clock);
                if (created.IsFailure)
                {
                    throw new InvalidOperationException(
                        $"Could not create specification '{pending.DefinitionId}' for trim-year '{pending.TrimYearId}': {created.Error.Message}");
                }

                dbContext.VehicleSpecifications.Add(created.Value);
            }
        }
    }

    private static Dictionary<string, SpecificationValueType> DetermineValueTypes(IEnumerable<VehicleSpecLeaf> leaves)
    {
        var kindsByCode = new Dictionary<string, HashSet<VehicleSpecLeafKind>>(StringComparer.OrdinalIgnoreCase);
        foreach (var leaf in leaves)
        {
            var code = leaf.Code.Trim().ToLowerInvariant();
            if (!kindsByCode.TryGetValue(code, out var kinds))
            {
                kinds = [];
                kindsByCode[code] = kinds;
            }

            kinds.Add(leaf.Kind);
        }

        var types = new Dictionary<string, SpecificationValueType>(StringComparer.OrdinalIgnoreCase);
        foreach (var (code, kinds) in kindsByCode)
        {
            var nonNullKinds = kinds.Where(kind => kind != VehicleSpecLeafKind.JsonNull).ToHashSet();
            types[code] = nonNullKinds switch
            {
                var set when set.Count == 1 && set.Contains(VehicleSpecLeafKind.JsonNumber) =>
                    SpecificationValueType.Numeric,
                var set when set.Count == 1 && set.Contains(VehicleSpecLeafKind.JsonBoolean) =>
                    SpecificationValueType.Boolean,
                var set when set.Count == 0 =>
                    SpecificationUnits.InferFor(code) is not null
                        ? SpecificationValueType.Numeric
                        : SpecificationValueType.Text,
                _ => SpecificationValueType.Text,
            };
        }

        return types;
    }

    private static async Task<Dictionary<string, SpecificationDefinition>> EnsureDefinitionsAsync(
        CatalogDbContext dbContext,
        Dictionary<string, SpecificationValueType> valueTypes,
        IClock clock,
        CancellationToken cancellationToken)
    {
        var definitions = (await dbContext.SpecificationDefinitions
                .ToListAsync(cancellationToken))
            .ToDictionary(definition => definition.Code, StringComparer.OrdinalIgnoreCase);

        foreach (var (code, valueType) in valueTypes)
        {
            if (definitions.ContainsKey(code))
            {
                continue;
            }

            var created = SpecificationDefinition.Create(
                code,
                valueType,
                SpecificationUnits.InferFor(code),
                SpecificationGroups.RankOf(SpecificationDefinition.GroupOf(code)),
                clock);
            if (created.IsFailure)
            {
                continue;
            }

            definitions[code] = created.Value;
            dbContext.SpecificationDefinitions.Add(created.Value);
        }

        return definitions;
    }

    private static bool TryConvert(
        VehicleSpecLeaf leaf,
        SpecificationValueType valueType,
        out decimal? numericValue,
        out string? textValue,
        out bool? booleanValue)
    {
        numericValue = null;
        textValue = null;
        booleanValue = null;

        return valueType switch
        {
            SpecificationValueType.Numeric => TryToNumeric(leaf, out numericValue),
            SpecificationValueType.Boolean => TryToBoolean(leaf, out booleanValue),
            SpecificationValueType.Text => TryToText(leaf, out textValue),
            _ => false,
        };
    }

    private static bool TryToNumeric(VehicleSpecLeaf leaf, out decimal? numericValue)
    {
        numericValue = null;
        switch (leaf.Kind)
        {
            case VehicleSpecLeafKind.JsonNumber:
                if (!leaf.Value.TryGetDecimal(out var number))
                {
                    return false;
                }

                numericValue = number;
                return true;
            case VehicleSpecLeafKind.JsonString:
                var text = leaf.Value.GetString();
                if (!decimal.TryParse(text, NumberStyles.Number, CultureInfo.InvariantCulture, out var parsed))
                {
                    return false;
                }

                numericValue = parsed;
                return true;
            default:
                return false;
        }
    }

    private static bool TryToBoolean(VehicleSpecLeaf leaf, out bool? booleanValue)
    {
        booleanValue = null;
        switch (leaf.Kind)
        {
            case VehicleSpecLeafKind.JsonBoolean:
                booleanValue = leaf.Value.GetBoolean();
                return true;
            case VehicleSpecLeafKind.JsonString:
                var text = leaf.Value.GetString();
                if (!bool.TryParse(text, out var parsed))
                {
                    return false;
                }

                booleanValue = parsed;
                return true;
            default:
                return false;
        }
    }

    private static bool TryToText(VehicleSpecLeaf leaf, out string? textValue)
    {
        textValue = null;
        switch (leaf.Kind)
        {
            case VehicleSpecLeafKind.JsonString:
                textValue = leaf.Value.GetString();
                return textValue is not null;
            case VehicleSpecLeafKind.JsonNumber:
                textValue = leaf.Value.GetRawText();
                return true;
            case VehicleSpecLeafKind.JsonBoolean:
                textValue = leaf.Value.GetBoolean() ? "true" : "false";
                return true;
            default:
                return false;
        }
    }

    private static SpecSource ParseSource(VehicleSnapshot snapshot)
    {
        string? sourceName = null;
        string? sourceUrl = null;
        DateTimeOffset? verifiedAt = null;

        if (!string.IsNullOrWhiteSpace(snapshot.ProvenanceJson))
        {
            try
            {
                using var document = JsonDocument.Parse(snapshot.ProvenanceJson);
                var root = document.RootElement;
                if (root.ValueKind == JsonValueKind.Object)
                {
                    sourceName = GetString(root, "source_name");
                    sourceUrl = GetString(root, "source_url");
                    var verifiedText = GetString(root, "verified_at");
                    if (!string.IsNullOrWhiteSpace(verifiedText)
                        && DateTimeOffset.TryParse(
                            verifiedText,
                            CultureInfo.InvariantCulture,
                            DateTimeStyles.AdjustToUniversal,
                            out var parsedVerifiedAt))
                    {
                        verifiedAt = parsedVerifiedAt;
                    }
                }
            }
            catch (JsonException)
            {
                // Provenance is descriptive; an unparsable block must not fail the whole import.
            }
        }

        var status = Enum.TryParse<SpecificationVerificationStatus>(
                snapshot.VerificationStatus, ignoreCase: true, out var parsedStatus)
            ? parsedStatus
            : SpecificationVerificationStatus.Unverified;

        if (status is SpecificationVerificationStatus.Verified or SpecificationVerificationStatus.Rejected)
        {
            if (verifiedAt is null || string.IsNullOrWhiteSpace(sourceName))
            {
                status = SpecificationVerificationStatus.Unverified;
                verifiedAt = null;
            }
        }
        else
        {
            verifiedAt = null;
        }

        return new SpecSource(
            string.IsNullOrWhiteSpace(sourceName) ? null : sourceName.Trim(),
            string.IsNullOrWhiteSpace(sourceUrl) ? null : sourceUrl.Trim(),
            status,
            verifiedAt);
    }

    private static string? GetString(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
