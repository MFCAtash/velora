using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

/// <summary>
/// Synchronizes typed features from the <c>features/options/packages</c> arrays of vehicle
/// snapshots (B-03). Definitions are the slugified canonical texts, categories are the fixed
/// taxonomy tags from <see cref="FeatureCategoryRules"/>, and each touched trim-year's
/// assignment set is upserted/pruned to match the snapshot (same contract as B-02 specs).
/// </summary>
internal static class VehicleFeatureSync
{
    private sealed record PendingFeature(
        Guid TrimYearId,
        Guid DefinitionId,
        FeatureKind Kind,
        string? SourceName,
        string? SourceUrl,
        SpecificationVerificationStatus VerificationStatus,
        DateTimeOffset? VerifiedAt);

    private sealed record FeatureSource(
        string? SourceName,
        string? SourceUrl,
        SpecificationVerificationStatus VerificationStatus,
        DateTimeOffset? VerifiedAt);

    private static readonly (string Section, FeatureKind Kind)[] Sections =
    [
        ("features", FeatureKind.Standard),
        ("options", FeatureKind.Option),
        ("packages", FeatureKind.Package),
    ];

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

        var categoriesByCode = await EnsureCategoriesAsync(dbContext, clock, cancellationToken);
        var definitionsByCode = (await dbContext.FeatureDefinitions.ToListAsync(cancellationToken))
            .ToDictionary(definition => definition.Code, StringComparer.OrdinalIgnoreCase);

        var desired = new Dictionary<(Guid TrimYearId, Guid DefinitionId, FeatureKind Kind), PendingFeature>();
        var touchedDefinitionIds = new HashSet<Guid>();

        foreach (var item in items)
        {
            var source = ParseSource(item.Snapshot);
            foreach (var (text, kind) in ExtractEntries(item.Snapshot))
            {
                var code = VehicleFeatureDefinition.SlugFor(text);
                if (code.Length == 0)
                {
                    continue;
                }

                if (!definitionsByCode.TryGetValue(code, out var definition))
                {
                    var created = VehicleFeatureDefinition.Create(text, code, clock);
                    if (created.IsFailure)
                    {
                        continue;
                    }

                    definition = created.Value;
                    definitionsByCode[code] = definition;
                    dbContext.FeatureDefinitions.Add(definition);
                }

                touchedDefinitionIds.Add(definition.Id);
                desired[(item.TrimYearId, definition.Id, kind)] = new PendingFeature(
                    item.TrimYearId,
                    definition.Id,
                    kind,
                    source.SourceName,
                    source.SourceUrl,
                    source.VerificationStatus,
                    source.VerifiedAt);
            }
        }

        await SyncCategoryLinksAsync(
            dbContext, touchedDefinitionIds, definitionsByCode.Values, categoriesByCode, clock, cancellationToken);
        await SyncAssignmentsAsync(dbContext, items, desired, clock, cancellationToken);
    }

    private static async Task<Dictionary<string, FeatureCategory>> EnsureCategoriesAsync(
        CatalogDbContext dbContext,
        IClock clock,
        CancellationToken cancellationToken)
    {
        var categories = (await dbContext.FeatureCategories.ToListAsync(cancellationToken))
            .ToDictionary(category => category.Code, StringComparer.OrdinalIgnoreCase);

        foreach (var seed in FeatureCategoryRules.Categories)
        {
            if (categories.ContainsKey(seed.Code))
            {
                continue;
            }

            var created = FeatureCategory.Create(seed.Code, seed.Name, seed.SortOrder, clock);
            if (created.IsFailure)
            {
                continue;
            }

            categories[seed.Code] = created.Value;
            dbContext.FeatureCategories.Add(created.Value);
        }

        return categories;
    }

    private static async Task SyncCategoryLinksAsync(
        CatalogDbContext dbContext,
        HashSet<Guid> touchedDefinitionIds,
        IEnumerable<VehicleFeatureDefinition> allDefinitions,
        Dictionary<string, FeatureCategory> categoriesByCode,
        IClock clock,
        CancellationToken cancellationToken)
    {
        if (touchedDefinitionIds.Count == 0)
        {
            return;
        }

        var definitionIds = touchedDefinitionIds.ToArray();
        var existingLinks = await dbContext.FeatureCategoryAssignments
            .Where(link => definitionIds.Contains(link.FeatureDefinitionId))
            .ToListAsync(cancellationToken);

        var desiredPairs = new HashSet<(Guid DefinitionId, Guid CategoryId)>();
        foreach (var definition in allDefinitions.Where(d => touchedDefinitionIds.Contains(d.Id)))
        {
            foreach (var code in FeatureCategoryRules.CategoriesFor(definition.Name))
            {
                if (categoriesByCode.TryGetValue(code, out var category))
                {
                    desiredPairs.Add((definition.Id, category.Id));
                }
            }
        }

        foreach (var link in existingLinks)
        {
            if (!desiredPairs.Contains((link.FeatureDefinitionId, link.CategoryId)))
            {
                dbContext.FeatureCategoryAssignments.Remove(link);
            }
        }

        var existingPairs = existingLinks
            .Select(link => (link.FeatureDefinitionId, link.CategoryId))
            .ToHashSet();
        foreach (var (definitionId, categoryId) in desiredPairs)
        {
            if (existingPairs.Contains((definitionId, categoryId)))
            {
                continue;
            }

            var created = VehicleFeatureCategory.Create(definitionId, categoryId, clock);
            if (created.IsSuccess)
            {
                dbContext.FeatureCategoryAssignments.Add(created.Value);
            }
        }
    }

    private static async Task SyncAssignmentsAsync(
        CatalogDbContext dbContext,
        IReadOnlyList<VehicleSpecImportItem> items,
        Dictionary<(Guid TrimYearId, Guid DefinitionId, FeatureKind Kind), PendingFeature> desired,
        IClock clock,
        CancellationToken cancellationToken)
    {
        var touchedTrimYears = items.Select(item => item.TrimYearId).Distinct().ToArray();
        if (touchedTrimYears.Length == 0)
        {
            return;
        }

        var existingRows = await dbContext.TrimYearFeatures
            .Where(row => touchedTrimYears.Contains(row.TrimYearId))
            .ToListAsync(cancellationToken);
        var existingByKey = existingRows.ToDictionary(
            row => (row.TrimYearId, row.FeatureDefinitionId, row.Kind));

        foreach (var row in existingRows)
        {
            if (!desired.ContainsKey((row.TrimYearId, row.FeatureDefinitionId, row.Kind)))
            {
                dbContext.TrimYearFeatures.Remove(row);
            }
        }

        foreach (var pending in desired.Values)
        {
            if (existingByKey.TryGetValue(
                    (pending.TrimYearId, pending.DefinitionId, pending.Kind), out var existing))
            {
                var applied = existing.Apply(
                    pending.SourceName,
                    pending.SourceUrl,
                    pending.VerificationStatus,
                    pending.VerifiedAt,
                    clock);
                if (applied.IsFailure)
                {
                    throw new InvalidOperationException(
                        $"Could not sync feature '{pending.DefinitionId}' for trim-year '{pending.TrimYearId}': {applied.Error.Message}");
                }
            }
            else
            {
                var created = TrimYearFeature.Create(
                    pending.TrimYearId,
                    pending.DefinitionId,
                    pending.Kind,
                    pending.SourceName,
                    pending.SourceUrl,
                    pending.VerificationStatus,
                    pending.VerifiedAt,
                    clock);
                if (created.IsFailure)
                {
                    throw new InvalidOperationException(
                        $"Could not create feature '{pending.DefinitionId}' for trim-year '{pending.TrimYearId}': {created.Error.Message}");
                }

                dbContext.TrimYearFeatures.Add(created.Value);
            }
        }
    }

    private static IEnumerable<(string Text, FeatureKind Kind)> ExtractEntries(VehicleSnapshot snapshot)
    {
        if (string.IsNullOrWhiteSpace(snapshot.SpecsJson))
        {
            yield break;
        }

        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(snapshot.SpecsJson);
        }
        catch (JsonException)
        {
            yield break;
        }

        using (document)
        {
            if (document.RootElement.ValueKind != JsonValueKind.Object)
            {
                yield break;
            }

            foreach (var (section, kind) in Sections)
            {
                if (!document.RootElement.TryGetProperty(section, out var array)
                    || array.ValueKind != JsonValueKind.Array)
                {
                    continue;
                }

                var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var entry in array.EnumerateArray())
                {
                    if (entry.ValueKind != JsonValueKind.String)
                    {
                        continue;
                    }

                    var text = entry.GetString()?.Trim();
                    if (string.IsNullOrWhiteSpace(text) || !seen.Add(text))
                    {
                        continue;
                    }

                    yield return (text, kind);
                }
            }
        }
    }

    private static FeatureSource ParseSource(VehicleSnapshot snapshot)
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

        return new FeatureSource(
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
