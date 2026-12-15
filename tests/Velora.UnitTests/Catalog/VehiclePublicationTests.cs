using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class VehiclePublicationTests
{
    private static readonly FakeClock Clock = new();

    private static Vehicle CreateVehicle() => Vehicle.Create(Snapshot(), Clock).Value;

    private static VehicleSnapshot Snapshot() => new(
        "bmw-m5-g90-2026",
        BrandSlug: "bmw",
        BrandName: "BMW",
        ModelSlug: "m5",
        ModelName: "M5",
        Generation: "G90",
        GenerationYearFrom: 2026,
        TrimSlug: "m5",
        TrimName: "M5",
        ModelYear: 2026,
        BodyType: "Sedan",
        FuelType: "Plug-in Hybrid",
        Transmission: "8-speed",
        Drivetrain: "AWD",
        EngineDescription: null,
        EngineDisplacementCc: null,
        PowerHp: 717,
        TorqueNm: 1000,
        Acceleration0To100S: 3.5m,
        TopSpeedKph: 305,
        AvailabilityStatus: "OnRequest",
        Location: null,
        SpecsJson: "{}",
        ProvenanceJson: "{}",
        VerificationStatus: "Unverified",
        Media: []);

    [Fact]
    public void NewVehicle_IsDraft_AndImporterApplyPreservesPublicationStatus()
    {
        var vehicle = CreateVehicle();
        Assert.Equal(PublicationStatus.Draft, vehicle.PublicationStatus);

        vehicle.SubmitForReview(Clock).ShouldSucceed();
        vehicle.Publish(Clock).ShouldSucceed();

        vehicle.Apply(Snapshot(), Clock);

        Assert.Equal(PublicationStatus.Published, vehicle.PublicationStatus);
    }

    [Fact]
    public void Publish_FromDraft_IsRejected()
    {
        var vehicle = CreateVehicle();

        var result = vehicle.Publish(Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle.publication.invalid_transition", result.Error.Code);
        Assert.Equal(PublicationStatus.Draft, vehicle.PublicationStatus);
    }

    [Fact]
    public void Submit_ThenPublish_Works_And_IsIdempotent()
    {
        var vehicle = CreateVehicle();

        Assert.True(vehicle.SubmitForReview(Clock).IsSuccess);
        Assert.Equal(PublicationStatus.InReview, vehicle.PublicationStatus);
        Assert.True(vehicle.SubmitForReview(Clock).IsSuccess);

        Assert.True(vehicle.Publish(Clock).IsSuccess);
        Assert.Equal(PublicationStatus.Published, vehicle.PublicationStatus);
        Assert.True(vehicle.Publish(Clock).IsSuccess);
    }

    [Fact]
    public void Reject_ReturnsToEditor_AndResubmitWorks()
    {
        var vehicle = CreateVehicle();
        vehicle.SubmitForReview(Clock).ShouldSucceed();

        Assert.True(vehicle.Reject(Clock).IsSuccess);
        Assert.Equal(PublicationStatus.Rejected, vehicle.PublicationStatus);

        Assert.True(vehicle.SubmitForReview(Clock).IsSuccess);
        Assert.True(vehicle.Publish(Clock).IsSuccess);
        Assert.Equal(PublicationStatus.Published, vehicle.PublicationStatus);
    }

    [Fact]
    public void Published_CannotGoBackToReviewOrReject()
    {
        var vehicle = CreateVehicle();
        vehicle.SubmitForReview(Clock).ShouldSucceed();
        vehicle.Publish(Clock).ShouldSucceed();

        Assert.True(vehicle.SubmitForReview(Clock).IsFailure);
        Assert.True(vehicle.Reject(Clock).IsFailure);
        Assert.Equal(PublicationStatus.Published, vehicle.PublicationStatus);
    }

    [Fact]
    public void Archive_WorksFromAnyActiveState_AndIsTerminal()
    {
        var vehicle = CreateVehicle();
        vehicle.SubmitForReview(Clock).ShouldSucceed();
        vehicle.Publish(Clock).ShouldSucceed();

        Assert.True(vehicle.Archive(Clock).IsSuccess);
        Assert.Equal(PublicationStatus.Archived, vehicle.PublicationStatus);
        Assert.True(vehicle.Archive(Clock).IsSuccess);

        Assert.True(vehicle.SubmitForReview(Clock).IsFailure);
        Assert.True(vehicle.Publish(Clock).IsFailure);
    }
}

internal static class VehiclePublicationTestExtensions
{
    public static void ShouldSucceed(this Velora.BuildingBlocks.Domain.Result result) =>
        Assert.True(result.IsSuccess, result.Error?.Message);
}
