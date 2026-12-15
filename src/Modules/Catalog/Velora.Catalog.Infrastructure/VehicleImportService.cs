using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Velora.BuildingBlocks.Domain;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;

namespace Velora.Catalog.Infrastructure;

internal sealed record VehicleImportPriorEntry(
    string VehicleId,
    bool Existed,
    VehicleSnapshot? Snapshot,
    Guid? TrimYearId,
    string? PublicationStatus);

/// <summary>
/// Two-phase CSV vehicle import (B-07). Preview validates and diffs without writing vehicles;
/// apply executes the stored payload in one transaction through the same taxonomy/spec/feature
/// syncs as the JSON importer; rollback restores the exact prior vehicle state captured at preview.
/// </summary>
public sealed class VehicleImportService(CatalogDbContext dbContext, IClock clock) : IVehicleImportService
{
    public const int MaxCsvBytes = 5 * 1024 * 1024;

    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    public async Task<Result<VehicleImportPreviewDto>> PreviewAsync(
        byte[] csvBytes,
        string fileName,
        CancellationToken cancellationToken = default)
    {
        if (csvBytes is null || csvBytes.Length == 0)
        {
            return Result.Failure<VehicleImportPreviewDto>(Error.Validation(
                "vehicle_import.csv.empty", "CSV file is empty."));
        }

        if (csvBytes.Length > MaxCsvBytes)
        {
            return Result.Failure<VehicleImportPreviewDto>(Error.Validation(
                "vehicle_import.csv.too_large", $"CSV file exceeds {MaxCsvBytes} bytes."));
        }

        var csvText = Encoding.UTF8.GetString(csvBytes);
        if (!VehicleCsvParser.TryParse(csvText, out var parsed, out var parseError) || parsed is null)
        {
            return Result.Failure<VehicleImportPreviewDto>(Error.Validation(
                "vehicle_import.csv.invalid", parseError));
        }

        var brandSlugs = (await dbContext.Brands
                .AsNoTracking()
                .Where(b => b.DeletedAt == null)
                .ToListAsync(cancellationToken))
            .Select(b => b.Slug.Value)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var validSnapshots = new List<(VehicleSnapshot Snapshot, int Line)>();
        var errorRows = parsed.Errors
            .GroupBy(e => e.Line)
            .ToDictionary(g => g.Key, g => (VehicleId: g.First().VehicleId, Messages: g.Select(e => e.Message).ToList()));

        for (var i = 0; i < parsed.Snapshots.Count; i++)
        {
            var snapshot = parsed.Snapshots[i];
            var line = parsed.SnapshotLineNumbers[i];
            if (!brandSlugs.Contains(snapshot.BrandSlug))
            {
                errorRows[line] = (snapshot.VehicleId, [$"Brand '{snapshot.BrandSlug}' does not exist; create the brand first."]);
                continue;
            }

            validSnapshots.Add((snapshot, line));
        }

        var validIds = validSnapshots.Select(x => x.Snapshot.VehicleId).ToArray();
        var existingById = validIds.Length == 0
            ? new Dictionary<string, Vehicle>(StringComparer.OrdinalIgnoreCase)
            : (await dbContext.Vehicles
                    .AsNoTracking()
                    .Include(v => v.Media)
                    .Where(v => validIds.Contains(v.Id))
                    .ToListAsync(cancellationToken))
                .ToDictionary(v => v.Id, StringComparer.OrdinalIgnoreCase);

        var rows = new List<VehicleImportRowDto>();
        var priorEntries = new List<VehicleImportPriorEntry>();
        var insertCount = 0;
        var updateCount = 0;
        var unchangedCount = 0;

        foreach (var (snapshot, line) in validSnapshots)
        {
            if (!existingById.TryGetValue(snapshot.VehicleId, out var existing))
            {
                insertCount++;
                rows.Add(new VehicleImportRowDto(line, snapshot.VehicleId, "insert", [], []));
                priorEntries.Add(new VehicleImportPriorEntry(snapshot.VehicleId, false, null, null, null));
                continue;
            }

            var changed = Compare(existing, snapshot);
            var action = changed.Count == 0 ? "unchanged" : "update";
            if (changed.Count == 0)
            {
                unchangedCount++;
            }
            else
            {
                updateCount++;
            }

            rows.Add(new VehicleImportRowDto(line, snapshot.VehicleId, action, changed, []));
            priorEntries.Add(new VehicleImportPriorEntry(
                snapshot.VehicleId,
                true,
                ToSnapshot(existing),
                existing.TrimYearId,
                existing.PublicationStatus.ToString()));
        }

        foreach (var (line, (vehicleId, messages)) in errorRows.OrderBy(kv => kv.Key))
        {
            rows.Add(new VehicleImportRowDto(line, vehicleId, "error", [], messages));
        }

        rows = rows.OrderBy(r => r.Line).ToList();
        var payload = validSnapshots.Select(x => x.Snapshot).ToList();
        var preview = new VehicleImportPreviewDto(
            Guid.Empty,
            ImportBatchStatus.Validated.ToString(),
            parsed.TotalRows,
            insertCount,
            updateCount,
            unchangedCount,
            errorRows.Count,
            rows);

        var created = VehicleImportBatch.CreateValidated(
            fileName,
            parsed.TotalRows,
            insertCount,
            updateCount,
            unchangedCount,
            errorRows.Count,
            JsonSerializer.Serialize(preview, JsonOptions),
            JsonSerializer.Serialize(payload, JsonOptions),
            JsonSerializer.Serialize(priorEntries, JsonOptions),
            clock);
        if (created.IsFailure)
        {
            return Result.Failure<VehicleImportPreviewDto>(created.Error);
        }

        var batch = created.Value;
        dbContext.VehicleImportBatches.Add(batch);
        preview = preview with { BatchId = batch.Id };
        batch.ReplaceReport(JsonSerializer.Serialize(preview, JsonOptions), clock);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(preview);
    }

    public async Task<Result<VehicleImportPreviewDto>> ApplyAsync(
        Guid batchId,
        CancellationToken cancellationToken = default)
    {
        var batch = await dbContext.VehicleImportBatches
            .FirstOrDefaultAsync(b => b.Id == batchId, cancellationToken);
        if (batch is null)
        {
            return Result.Failure<VehicleImportPreviewDto>(Error.NotFound(
                "vehicle_import.not_found", "Import batch was not found."));
        }

        if (batch.Status == ImportBatchStatus.Applied)
        {
            return Result.Success(ToPreview(batch));
        }

        var snapshots = JsonSerializer.Deserialize<List<VehicleSnapshot>>(batch.PayloadJson, JsonOptions) ?? [];
        try
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
            var taxonomy = await VehicleTaxonomyResolver.CreateAsync(dbContext, clock, cancellationToken);
            var specificationItems = new List<VehicleSpecImportItem>();

            foreach (var snapshot in snapshots)
            {
                var resolvedTrimYearId = taxonomy.Resolve(snapshot);
                var existing = await dbContext.Vehicles
                    .Include(v => v.Media)
                    .FirstOrDefaultAsync(v => v.Id == snapshot.VehicleId, cancellationToken);

                if (existing is null)
                {
                    var createdVehicle = Vehicle.Create(snapshot, clock);
                    if (createdVehicle.IsFailure)
                    {
                        throw new InvalidOperationException(
                            $"Vehicle '{snapshot.VehicleId}' failed validation: {createdVehicle.Error.Message}");
                    }

                    createdVehicle.Value.AssignTaxonomy(resolvedTrimYearId, clock);
                    dbContext.Vehicles.Add(createdVehicle.Value);
                }
                else
                {
                    existing.Apply(snapshot, clock);
                    if (resolvedTrimYearId is not null)
                    {
                        existing.AssignTaxonomy(resolvedTrimYearId, clock);
                    }
                }

                var effectiveTrimYearId = resolvedTrimYearId
                    ?? await dbContext.Vehicles
                        .AsNoTracking()
                        .Where(v => v.Id == snapshot.VehicleId)
                        .Select(v => v.TrimYearId)
                        .FirstOrDefaultAsync(cancellationToken);
                if (effectiveTrimYearId is not null)
                {
                    specificationItems.Add(new VehicleSpecImportItem(snapshot, effectiveTrimYearId.Value));
                }
            }

            await VehicleSpecificationSync.SyncAsync(dbContext, specificationItems, clock, cancellationToken);
            await VehicleFeatureSync.SyncAsync(dbContext, specificationItems, clock, cancellationToken);

            var marked = batch.MarkApplied(clock);
            if (marked.IsFailure)
            {
                throw new InvalidOperationException(marked.Error.Message);
            }

            batch.ReplaceReport(
                JsonSerializer.Serialize(ToPreview(batch) with { Status = batch.Status.ToString() }, JsonOptions),
                clock);
            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return Result.Success(ToPreview(batch));
        }
        catch (Exception ex)
        {
            dbContext.ChangeTracker.Clear();
            var failedBatch = await dbContext.VehicleImportBatches
                .FirstOrDefaultAsync(b => b.Id == batchId, cancellationToken);
            if (failedBatch is not null)
            {
                failedBatch.MarkFailed(clock);
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            return Result.Failure<VehicleImportPreviewDto>(Error.Failure(
                "vehicle_import.apply_failed", $"Import apply failed and was rolled back: {ex.Message}"));
        }
    }

    public async Task<Result<VehicleImportPreviewDto>> RollbackAsync(
        Guid batchId,
        CancellationToken cancellationToken = default)
    {
        var batch = await dbContext.VehicleImportBatches
            .FirstOrDefaultAsync(b => b.Id == batchId, cancellationToken);
        if (batch is null)
        {
            return Result.Failure<VehicleImportPreviewDto>(Error.NotFound(
                "vehicle_import.not_found", "Import batch was not found."));
        }

        if (batch.Status == ImportBatchStatus.RolledBack)
        {
            return Result.Success(ToPreview(batch));
        }

        if (batch.Status != ImportBatchStatus.Applied)
        {
            return Result.Failure<VehicleImportPreviewDto>(Error.Validation(
                "vehicle_import.invalid_transition", $"Import batch cannot be rolled back from {batch.Status}."));
        }

        var priorEntries = JsonSerializer.Deserialize<List<VehicleImportPriorEntry>>(batch.PriorStateJson, JsonOptions) ?? [];
        try
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
            var specificationItems = new List<VehicleSpecImportItem>();

            foreach (var entry in priorEntries)
            {
                var existing = await dbContext.Vehicles
                    .Include(v => v.Media)
                    .FirstOrDefaultAsync(v => v.Id == entry.VehicleId, cancellationToken);

                if (!entry.Existed)
                {
                    if (existing is not null)
                    {
                        dbContext.Vehicles.Remove(existing);
                    }

                    continue;
                }

                if (existing is null || entry.Snapshot is null)
                {
                    continue;
                }

                var publicationStatus = Enum.TryParse<PublicationStatus>(
                        entry.PublicationStatus, ignoreCase: true, out var parsedStatus)
                    ? parsedStatus
                    : PublicationStatus.Draft;
                existing.RestoreFromRollback(entry.Snapshot, entry.TrimYearId, publicationStatus, clock);
                if (entry.TrimYearId is not null)
                {
                    specificationItems.Add(new VehicleSpecImportItem(entry.Snapshot, entry.TrimYearId.Value));
                }
            }

            await VehicleSpecificationSync.SyncAsync(dbContext, specificationItems, clock, cancellationToken);
            await VehicleFeatureSync.SyncAsync(dbContext, specificationItems, clock, cancellationToken);

            var marked = batch.MarkRolledBack(clock);
            if (marked.IsFailure)
            {
                throw new InvalidOperationException(marked.Error.Message);
            }

            batch.ReplaceReport(
                JsonSerializer.Serialize(ToPreview(batch) with { Status = batch.Status.ToString() }, JsonOptions),
                clock);
            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return Result.Success(ToPreview(batch));
        }
        catch (Exception ex)
        {
            dbContext.ChangeTracker.Clear();
            return Result.Failure<VehicleImportPreviewDto>(Error.Failure(
                "vehicle_import.rollback_failed", $"Import rollback failed: {ex.Message}"));
        }
    }

    public async Task<VehicleImportPreviewDto?> GetAsync(
        Guid batchId,
        CancellationToken cancellationToken = default)
    {
        var batch = await dbContext.VehicleImportBatches
            .AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == batchId, cancellationToken);
        return batch is null ? null : ToPreview(batch);
    }

    private static VehicleImportPreviewDto ToPreview(VehicleImportBatch batch)
    {
        try
        {
            var stored = JsonSerializer.Deserialize<VehicleImportPreviewDto>(batch.ReportJson, JsonOptions);
            if (stored is not null)
            {
                return stored with { Status = batch.Status.ToString() };
            }
        }
        catch (JsonException)
        {
            // Fall through to the minimal reconstruction below.
        }

        return new VehicleImportPreviewDto(
            batch.Id,
            batch.Status.ToString(),
            batch.TotalRows,
            batch.InsertCount,
            batch.UpdateCount,
            batch.UnchangedCount,
            batch.ErrorCount,
            []);
    }

    private static VehicleSnapshot ToSnapshot(Vehicle vehicle) => new(
        vehicle.Id,
        vehicle.BrandSlug,
        vehicle.BrandName,
        vehicle.ModelSlug,
        vehicle.ModelName,
        vehicle.Generation,
        vehicle.GenerationYearFrom,
        vehicle.TrimSlug,
        vehicle.TrimName,
        vehicle.ModelYear,
        vehicle.BodyType,
        vehicle.FuelType,
        vehicle.Transmission,
        vehicle.Drivetrain,
        vehicle.EngineDescription,
        vehicle.EngineDisplacementCc,
        vehicle.PowerHp,
        vehicle.TorqueNm,
        vehicle.Acceleration0To100S,
        vehicle.TopSpeedKph,
        vehicle.AvailabilityStatus,
        vehicle.Location,
        vehicle.SpecsJson,
        vehicle.ProvenanceJson,
        vehicle.VerificationStatus,
        vehicle.Media
            .Select(m => new VehicleMedia(
                m.VehicleId, m.Type, m.Angle, m.File, m.Alt, m.Credit, m.License, m.SourceUrl, m.Verified, m.VerifiedBy))
            .ToList());

    private static List<string> Compare(Vehicle existing, VehicleSnapshot snapshot)
    {
        var changed = new List<string>();
        void Check(string field, bool differs)
        {
            if (differs)
            {
                changed.Add(field);
            }
        }

        Check("BrandSlug", existing.BrandSlug != snapshot.BrandSlug);
        Check("BrandName", existing.BrandName != snapshot.BrandName);
        Check("ModelSlug", existing.ModelSlug != snapshot.ModelSlug);
        Check("ModelName", existing.ModelName != snapshot.ModelName);
        Check("Generation", existing.Generation != snapshot.Generation);
        Check("GenerationYearFrom", existing.GenerationYearFrom != snapshot.GenerationYearFrom);
        Check("TrimSlug", existing.TrimSlug != snapshot.TrimSlug);
        Check("TrimName", existing.TrimName != snapshot.TrimName);
        Check("ModelYear", existing.ModelYear != snapshot.ModelYear);
        Check("BodyType", existing.BodyType != snapshot.BodyType);
        Check("FuelType", existing.FuelType != snapshot.FuelType);
        Check("Transmission", existing.Transmission != snapshot.Transmission);
        Check("Drivetrain", existing.Drivetrain != snapshot.Drivetrain);
        Check("EngineDescription", existing.EngineDescription != snapshot.EngineDescription);
        Check("EngineDisplacementCc", existing.EngineDisplacementCc != snapshot.EngineDisplacementCc);
        Check("PowerHp", existing.PowerHp != snapshot.PowerHp);
        Check("TorqueNm", existing.TorqueNm != snapshot.TorqueNm);
        Check("Acceleration0To100S", existing.Acceleration0To100S != snapshot.Acceleration0To100S);
        Check("TopSpeedKph", existing.TopSpeedKph != snapshot.TopSpeedKph);
        Check("AvailabilityStatus", existing.AvailabilityStatus != snapshot.AvailabilityStatus);
        Check("Location", existing.Location != snapshot.Location);
        Check("SpecsJson", CanonicalJson(existing.SpecsJson) != CanonicalJson(snapshot.SpecsJson));
        Check("ProvenanceJson", CanonicalJson(existing.ProvenanceJson) != CanonicalJson(snapshot.ProvenanceJson));
        Check("VerificationStatus", existing.VerificationStatus != snapshot.VerificationStatus);

        var existingFiles = existing.Media.Select(m => m.File).ToList();
        var snapshotFiles = snapshot.Media.Select(m => m.File).ToList();
        Check("Media", !existingFiles.SequenceEqual(snapshotFiles));
        return changed;
    }

    private static string CanonicalJson(string json)
    {
        try
        {
            var node = JsonNode.Parse(json);
            return CanonicalNode(node)?.ToJsonString() ?? json;
        }
        catch (JsonException)
        {
            return json;
        }
    }

    private static JsonNode? CanonicalNode(JsonNode? node) => node switch
    {
        JsonObject obj => new JsonObject(
            obj.OrderBy(kv => kv.Key, StringComparer.Ordinal)
                .Select(kv => new KeyValuePair<string, JsonNode?>(kv.Key, CanonicalNode(kv.Value)))),
        JsonArray array => new JsonArray(array.Select(CanonicalNode).ToArray()),
        _ => node?.DeepClone(),
    };
}
