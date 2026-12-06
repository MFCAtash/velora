using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleTests
{
    private static readonly FakeClock Clock = new();

    private static VehicleSnapshot Snapshot(
        string id = "bmw-m5-g90-2026",
        IReadOnlyList<VehicleMedia>? media = null) => new(
            id,
            BrandSlug: "bmw",
            BrandName: "BMW",
            ModelSlug: "m5",
            ModelName: "M5",
            Generation: "G90",
            GenerationYearFrom: 2026,
            TrimSlug: "m5",
            TrimName: "M5",
            ModelYear: 2026,
            BodyType: "Performance Luxury Sedan",
            FuelType: "Plug-in Hybrid",
            Transmission: "8-speed",
            Drivetrain: "AWD",
            EngineDescription: "4.4L V8",
            EngineDisplacementCc: 4395,
            PowerHp: 717,
            TorqueNm: 1000,
            Acceleration0To100S: 3.5m,
            TopSpeedKph: 250,
            AvailabilityStatus: "OnRequest",
            Location: null,
            SpecsJson: "{}",
            ProvenanceJson: "{\"verification_status\":\"Unverified\"}",
            VerificationStatus: "Unverified",
            Media: media ?? []);

    [Fact]
    public void Create_Requires_NonEmpty_VehicleId()
    {
        var result = Vehicle.Create(Snapshot(id: "  "), Clock);
        Assert.True(result.IsFailure);
        Assert.Equal("vehicle.id.empty", result.Error.Code);
    }

    [Fact]
    public void Create_Is_Successful_And_Defaults_Unverified()
    {
        var result = Vehicle.Create(Snapshot(), Clock);
        Assert.True(result.IsSuccess);
        var v = result.Value;
        Assert.Equal("bmw-m5-g90-2026", v.Id);
        Assert.Equal("Unverified", v.VerificationStatus);
        Assert.Equal("OnRequest", v.AvailabilityStatus);
        Assert.False(v.IsConcept);
    }

    [Fact]
    public void Concept_Vehicle_Is_Flagged()
    {
        var v = Vehicle.Create(Snapshot("jaguar-type-00-concept-2026") with { AvailabilityStatus = "Concept" }, Clock).Value;
        Assert.True(v.IsConcept);
    }

    [Fact]
    public void Apply_Is_Idempotent_Replaces_Media_And_Does_Not_Duplicate()
    {
        var v = Vehicle.Create(Snapshot(), Clock).Value;
        var media = new List<VehicleMedia> { new(v.Id, "image", "unreviewed", "/media/x.jpg", "x", null, null, null, false, null) };

        v.Apply(Snapshot(media: media), Clock);
        v.Apply(Snapshot(media: media), Clock);

        Assert.Single(v.Media);
    }

    [Fact]
    public void No_Price_Or_Vin_Members_On_Aggregate()
    {
        var type = typeof(Vehicle);
        var forbidden = new[] { "Price", "Vin", "VIN", "Listing", "BasePrice", "MarketPrice", "FinalPrice" };
        foreach (var name in forbidden)
        {
            Assert.DoesNotContain(type.GetProperties(), p => p.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
        }
    }

}
