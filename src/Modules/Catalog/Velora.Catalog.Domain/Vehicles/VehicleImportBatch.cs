using Velora.BuildingBlocks.Domain;

namespace Velora.Catalog.Domain.Vehicles;

/// <summary>Lifecycle of a CSV import batch (B-07).</summary>
public enum ImportBatchStatus
{
    Validated = 0,
    Applied = 1,
    RolledBack = 2,
    Failed = 3,
}

/// <summary>
/// One vehicle CSV import batch (B-07). The payload (normalized snapshots) and prior state
/// (for rollback) are stored as JSON so apply/rollback never depend on the uploaded file again.
/// </summary>
public sealed class VehicleImportBatch : AggregateRoot<Guid>
{
    private VehicleImportBatch()
    {
    }

    private VehicleImportBatch(
        Guid id,
        string fileName,
        ImportBatchStatus status,
        int totalRows,
        int insertCount,
        int updateCount,
        int unchangedCount,
        int errorCount,
        string reportJson,
        string payloadJson,
        string priorStateJson,
        DateTimeOffset now)
        : base(id)
    {
        FileName = fileName;
        Status = status;
        TotalRows = totalRows;
        InsertCount = insertCount;
        UpdateCount = updateCount;
        UnchangedCount = unchangedCount;
        ErrorCount = errorCount;
        ReportJson = reportJson;
        PayloadJson = payloadJson;
        PriorStateJson = priorStateJson;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string FileName { get; private set; } = string.Empty;

    public ImportBatchStatus Status { get; private set; }

    public int TotalRows { get; private set; }

    public int InsertCount { get; private set; }

    public int UpdateCount { get; private set; }

    public int UnchangedCount { get; private set; }

    public int ErrorCount { get; private set; }

    public string ReportJson { get; private set; } = "{}";

    public string PayloadJson { get; private set; } = "[]";

    public string PriorStateJson { get; private set; } = "[]";

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public DateTimeOffset? AppliedAt { get; private set; }

    public DateTimeOffset? RolledBackAt { get; private set; }

    public static Result<VehicleImportBatch> CreateValidated(
        string? fileName,
        int totalRows,
        int insertCount,
        int updateCount,
        int unchangedCount,
        int errorCount,
        string reportJson,
        string payloadJson,
        string priorStateJson,
        IClock clock)
    {
        var safeFileName = string.IsNullOrWhiteSpace(fileName) ? "import.csv" : fileName.Trim();
        if (safeFileName.Length > 255)
        {
            safeFileName = safeFileName[..255];
        }

        return Result.Success(new VehicleImportBatch(
            Guid.CreateVersion7(),
            safeFileName,
            ImportBatchStatus.Validated,
            totalRows,
            insertCount,
            updateCount,
            unchangedCount,
            errorCount,
            reportJson,
            payloadJson,
            priorStateJson,
            clock.UtcNow));
    }

    public Result MarkApplied(IClock clock)
    {
        if (Status == ImportBatchStatus.Applied)
        {
            return Result.Success();
        }

        if (Status != ImportBatchStatus.Validated)
        {
            return Result.Failure(Error.Validation(
                "vehicle_import.invalid_transition", $"Import batch cannot be applied from {Status}."));
        }

        Status = ImportBatchStatus.Applied;
        AppliedAt = clock.UtcNow;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public Result MarkRolledBack(IClock clock)
    {
        if (Status == ImportBatchStatus.RolledBack)
        {
            return Result.Success();
        }

        if (Status != ImportBatchStatus.Applied)
        {
            return Result.Failure(Error.Validation(
                "vehicle_import.invalid_transition", $"Import batch cannot be rolled back from {Status}."));
        }

        Status = ImportBatchStatus.RolledBack;
        RolledBackAt = clock.UtcNow;
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }

    public void MarkFailed(IClock clock)
    {
        Status = ImportBatchStatus.Failed;
        UpdatedAt = clock.UtcNow;
    }

    public void ReplaceReport(string reportJson, IClock clock)
    {
        ReportJson = reportJson;
        UpdatedAt = clock.UtcNow;
    }
}
