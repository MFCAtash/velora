using Velora.BuildingBlocks.Domain;

namespace Velora.Inventory.Domain;

/// <summary>Outcome a technician recorded for one checklist item.</summary>
public enum InspectionItemStatus
{
    Ok,
    Watch,
    Attention,
}

/// <summary>
/// The fixed inspection checklist (unit 4). Stable codes shared with the web client; the SQL check
/// constraint mirrors this list, so any change must update both.
/// </summary>
public static class InspectionChecklist
{
    public const string BodyPaint = "body_paint";
    public const string Tires = "tires";
    public const string GlassMirrors = "glass_mirrors";
    public const string Documents = "documents";
    public const string BatteryElectrics = "battery_electrics";
    public const string Interior = "interior";

    private static readonly string[] Codes =
    [
        BodyPaint,
        Tires,
        GlassMirrors,
        Documents,
        BatteryElectrics,
        Interior,
    ];

    /// <summary>The checklist in the order a technician walks it.</summary>
    public static IReadOnlyList<string> All => Codes;

    public static bool IsKnown(string code) => Array.IndexOf(Codes, code) >= 0;

    public static int IndexOf(string code) => Array.IndexOf(Codes, code);
}

/// <summary>Input for one checklist item. Codes/values arrive from a request body, so they may be null.</summary>
public sealed record InspectionItemInput(string? Code, InspectionItemStatus Status, string? Detail);

/// <summary>
/// Pre-delivery / arrival inspection record for one physical vehicle (unit 4 backend).
///
/// Inventory owns this because it is a fact about a physical unit, not catalog reference data
/// (ADR-006). At most one current inspection exists per <see cref="VehicleId"/> (unique index).
/// <see cref="Score"/> is optional on purpose: an inspection that was not scored stays unscored
/// instead of being guessed. Scope is the new-vehicle path; used-car <c>ConditionReport</c>/
/// <c>Inspection</c> remain slice C1 (ADR-014).
/// </summary>
public sealed class VehicleInspection : AggregateRoot<Guid>, IAuditable
{
    public const int MaxVehicleIdLength = 120;
    public const int MaxInspectorNameLength = 160;
    public const int MaxNoteLength = 2000;
    public const int MaxCodeLength = 64;
    public const int MaxDetailLength = 200;

    private readonly List<VehicleInspectionItem> _items = [];

    private VehicleInspection()
    {
    }

    private VehicleInspection(Guid id, string vehicleId, DateTimeOffset now) : base(id)
    {
        VehicleId = vehicleId;
        CreatedAt = now;
        UpdatedAt = now;
    }

    public string VehicleId { get; private set; } = string.Empty;

    /// <summary>Overall condition score 0–100, or <c>null</c> when the inspection was not scored.</summary>
    public int? Score { get; private set; }

    public string InspectorName { get; private set; } = string.Empty;

    public DateOnly InspectedOn { get; private set; }

    public string? Note { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public IReadOnlyCollection<VehicleInspectionItem> Items => _items.AsReadOnly();

    public static Result<VehicleInspection> Create(
        string vehicleId,
        int? score,
        string? inspectorName,
        DateOnly inspectedOn,
        string? note,
        IReadOnlyList<InspectionItemInput>? items,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);

        var vehicle = (vehicleId ?? string.Empty).Trim();
        if (vehicle.Length == 0)
        {
            return Result.Failure<VehicleInspection>(
                Error.Validation("inspection.vehicle.required", "Vehicle id is required."));
        }

        if (vehicle.Length > MaxVehicleIdLength)
        {
            return Result.Failure<VehicleInspection>(
                Error.Validation("inspection.vehicle.too_long", $"Vehicle id must be at most {MaxVehicleIdLength} characters."));
        }

        var inspection = new VehicleInspection(Guid.CreateVersion7(), vehicle, clock.UtcNow);
        var applied = inspection.Apply(score, inspectorName, inspectedOn, note, items, clock);
        return applied.IsFailure
            ? Result.Failure<VehicleInspection>(applied.Error)
            : Result.Success(inspection);
    }

    /// <summary>Replaces the recorded values of an existing inspection (the vehicle keeps one current report).</summary>
    public Result Update(
        int? score,
        string? inspectorName,
        DateOnly inspectedOn,
        string? note,
        IReadOnlyList<InspectionItemInput>? items,
        IClock clock)
    {
        ArgumentNullException.ThrowIfNull(clock);
        return Apply(score, inspectorName, inspectedOn, note, items, clock);
    }

    private Result Apply(
        int? score,
        string? inspectorName,
        DateOnly inspectedOn,
        string? note,
        IReadOnlyList<InspectionItemInput>? items,
        IClock clock)
    {
        if (score is < 0 or > 100)
        {
            return Result.Failure(Error.Validation("inspection.score.out_of_range", "Score must be between 0 and 100."));
        }

        var inspector = (inspectorName ?? string.Empty).Trim();
        if (inspector.Length == 0)
        {
            return Result.Failure(Error.Validation("inspection.inspector.required", "Inspector name is required."));
        }

        if (inspector.Length > MaxInspectorNameLength)
        {
            return Result.Failure(Error.Validation(
                "inspection.inspector.too_long",
                $"Inspector name must be at most {MaxInspectorNameLength} characters."));
        }

        if (inspectedOn == default)
        {
            return Result.Failure(Error.Validation("inspection.inspected_on.required", "Inspection date is required."));
        }

        var normalizedNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        if (normalizedNote is { Length: > MaxNoteLength })
        {
            return Result.Failure(Error.Validation(
                "inspection.note.too_long",
                $"Note must be at most {MaxNoteLength} characters."));
        }

        if (items is null || items.Count == 0)
        {
            return Result.Failure(Error.Validation(
                "inspection.items.required",
                "At least one inspection item must be recorded."));
        }

        var normalized = new List<VehicleInspectionItem>(items.Count);
        var seen = new HashSet<string>(StringComparer.Ordinal);
        foreach (var item in items)
        {
            var code = (item.Code ?? string.Empty).Trim();
            if (code.Length == 0)
            {
                return Result.Failure(Error.Validation("inspection.item.code.required", "Each inspection item needs a code."));
            }

            if (code.Length > MaxCodeLength)
            {
                return Result.Failure(Error.Validation(
                    "inspection.item.code.too_long",
                    $"Inspection item code must be at most {MaxCodeLength} characters."));
            }

            if (!InspectionChecklist.IsKnown(code))
            {
                return Result.Failure(Error.Validation(
                    "inspection.item.code.unknown",
                    $"'{code}' is not part of the inspection checklist."));
            }

            if (!seen.Add(code))
            {
                return Result.Failure(Error.Validation(
                    "inspection.item.code.duplicate",
                    $"Inspection item '{code}' was recorded more than once."));
            }

            var detail = string.IsNullOrWhiteSpace(item.Detail) ? null : item.Detail.Trim();
            if (detail is { Length: > MaxDetailLength })
            {
                return Result.Failure(Error.Validation(
                    "inspection.item.detail.too_long",
                    $"Inspection detail must be at most {MaxDetailLength} characters."));
            }

            normalized.Add(new VehicleInspectionItem(Id, code, item.Status, detail, clock.UtcNow));
        }

        Score = score;
        InspectorName = inspector;
        InspectedOn = inspectedOn;
        Note = normalizedNote;
        _items.Clear();
        _items.AddRange(normalized);
        UpdatedAt = clock.UtcNow;
        return Result.Success();
    }
}

/// <summary>One recorded checklist observation (child of <see cref="VehicleInspection"/>).</summary>
public sealed class VehicleInspectionItem
{
    public VehicleInspectionItem()
    {
    }

    public VehicleInspectionItem(
        Guid inspectionId,
        string code,
        InspectionItemStatus status,
        string? detail,
        DateTimeOffset now)
    {
        InspectionId = inspectionId;
        Code = code;
        Status = status;
        Detail = detail;
        CreatedAt = now;
    }

    /// <summary>Database-generated key; empty until the item is persisted.</summary>
    public Guid Id { get; private set; }

    public Guid InspectionId { get; private set; }

    public string Code { get; private set; } = string.Empty;

    public InspectionItemStatus Status { get; private set; }

    public string? Detail { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }
}
