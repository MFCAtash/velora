using Velora.BuildingBlocks.Domain;
using Velora.Inventory.Domain;
using Velora.UnitTests.Fakes;
using Xunit;

namespace Velora.UnitTests.Inventory;

public sealed class VehicleInspectionTests
{
    private static readonly DateTimeOffset Start = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
    private static readonly DateOnly Day = new(2025, 11, 23);

    private static List<InspectionItemInput> ValidItems() =>
    [
        new(InspectionChecklist.BodyPaint, InspectionItemStatus.Ok, null),
        new(InspectionChecklist.Tires, InspectionItemStatus.Watch, " 80% "),
    ];

    private static VehicleInspection CreateValid(FakeClock clock) =>
        VehicleInspection.Create("bmw-m5-g90-2026", 92, " Sara Ahmadi ", Day, " note ", ValidItems(), clock).Value;

    [Fact]
    public void Create_trims_fields_and_records_items()
    {
        var clock = new FakeClock(Start);
        var inspection = CreateValid(clock);

        Assert.Equal("bmw-m5-g90-2026", inspection.VehicleId);
        Assert.Equal(92, inspection.Score);
        Assert.Equal("Sara Ahmadi", inspection.InspectorName);
        Assert.Equal(Day, inspection.InspectedOn);
        Assert.Equal("note", inspection.Note);
        Assert.Equal(Start, inspection.CreatedAt);
        Assert.Equal(Start, inspection.UpdatedAt);
        Assert.Equal(2, inspection.Items.Count);
    }

    [Fact]
    public void Create_allows_unscored_report_instead_of_guessing()
    {
        var clock = new FakeClock(Start);

        var result = VehicleInspection.Create("bmw-m5", null, "Inspector", Day, null, ValidItems(), clock);

        Assert.True(result.IsSuccess);
        Assert.Null(result.Value.Score);
        Assert.Null(result.Value.Note);
    }

    [Fact]
    public void Create_validation_failures()
    {
        var clock = new FakeClock(Start);

        AssertError(
            VehicleInspection.Create(" ", 90, "A", Day, null, ValidItems(), clock),
            "inspection.vehicle.required");
        AssertError(
            VehicleInspection.Create(new string('v', VehicleInspection.MaxVehicleIdLength + 1), 90, "A", Day, null, ValidItems(), clock),
            "inspection.vehicle.too_long");
        AssertError(
            VehicleInspection.Create("v", -1, "A", Day, null, ValidItems(), clock),
            "inspection.score.out_of_range");
        AssertError(
            VehicleInspection.Create("v", 101, "A", Day, null, ValidItems(), clock),
            "inspection.score.out_of_range");
        AssertError(
            VehicleInspection.Create("v", 90, " ", Day, null, ValidItems(), clock),
            "inspection.inspector.required");
        AssertError(
            VehicleInspection.Create("v", 90, new string('i', VehicleInspection.MaxInspectorNameLength + 1), Day, null, ValidItems(), clock),
            "inspection.inspector.too_long");
        AssertError(
            VehicleInspection.Create("v", 90, "A", default, null, ValidItems(), clock),
            "inspection.inspected_on.required");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, new string('n', VehicleInspection.MaxNoteLength + 1), ValidItems(), clock),
            "inspection.note.too_long");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, null, null, clock),
            "inspection.items.required");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, null, [], clock),
            "inspection.items.required");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, null, [new InspectionItemInput(null, InspectionItemStatus.Ok, null)], clock),
            "inspection.item.code.required");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, null, [new InspectionItemInput(" ", InspectionItemStatus.Ok, null)], clock),
            "inspection.item.code.required");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, null, [new InspectionItemInput(new string('c', VehicleInspection.MaxCodeLength + 1), InspectionItemStatus.Ok, null)], clock),
            "inspection.item.code.too_long");
        AssertError(
            VehicleInspection.Create("v", 90, "A", Day, null, [new InspectionItemInput("engine", InspectionItemStatus.Ok, null)], clock),
            "inspection.item.code.unknown");
        AssertError(
            VehicleInspection.Create(
                "v",
                90,
                "A",
                Day,
                null,
                [
                    new InspectionItemInput(InspectionChecklist.Tires, InspectionItemStatus.Ok, null),
                    new InspectionItemInput(InspectionChecklist.Tires, InspectionItemStatus.Watch, null),
                ],
                clock),
            "inspection.item.code.duplicate");
        AssertError(
            VehicleInspection.Create(
                "v",
                90,
                "A",
                Day,
                null,
                [new InspectionItemInput(InspectionChecklist.Tires, InspectionItemStatus.Ok, new string('d', VehicleInspection.MaxDetailLength + 1))],
                clock),
            "inspection.item.detail.too_long");
    }

    [Fact]
    public void Update_replaces_values_and_items_and_moves_updated_at()
    {
        var clock = new FakeClock(Start);
        var inspection = CreateValid(clock);
        clock.Advance(TimeSpan.FromHours(2));

        var updated = inspection.Update(
            null,
            " Reza ",
            new DateOnly(2025, 12, 1),
            null,
            [new InspectionItemInput(InspectionChecklist.Interior, InspectionItemStatus.Attention, " scratch ")],
            clock);

        Assert.True(updated.IsSuccess);
        Assert.Null(inspection.Score);
        Assert.Equal("Reza", inspection.InspectorName);
        Assert.Equal(new DateOnly(2025, 12, 1), inspection.InspectedOn);
        Assert.Null(inspection.Note);
        Assert.Equal(Start, inspection.CreatedAt);
        Assert.Equal(Start.AddHours(2), inspection.UpdatedAt);
        var item = Assert.Single(inspection.Items);
        Assert.Equal(InspectionChecklist.Interior, item.Code);
        Assert.Equal(InspectionItemStatus.Attention, item.Status);
        Assert.Equal("scratch", item.Detail);
        Assert.Equal(inspection.Id, item.InspectionId);
    }

    [Fact]
    public void Update_validation_failure_keeps_previous_report()
    {
        var clock = new FakeClock(Start);
        var inspection = CreateValid(clock);
        clock.Advance(TimeSpan.FromHours(1));

        var result = inspection.Update(101, "Reza", Day, null, ValidItems(), clock);

        Assert.True(result.IsFailure);
        Assert.Equal("inspection.score.out_of_range", result.Error.Code);
        Assert.Equal(92, inspection.Score);
        Assert.Equal("Sara Ahmadi", inspection.InspectorName);
        Assert.Equal(2, inspection.Items.Count);
        Assert.Equal(Start, inspection.UpdatedAt);
    }

    [Fact]
    public void Checklist_exposes_six_stable_codes()
    {
        Assert.Equal(6, InspectionChecklist.All.Count);
        Assert.True(InspectionChecklist.IsKnown(InspectionChecklist.BodyPaint));
        Assert.False(InspectionChecklist.IsKnown("engine"));
    }

    private static void AssertError(Result<VehicleInspection> result, string code)
    {
        Assert.True(result.IsFailure);
        Assert.Equal(code, result.Error.Code);
    }
}
