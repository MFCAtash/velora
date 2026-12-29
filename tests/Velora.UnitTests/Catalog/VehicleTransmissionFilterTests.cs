using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

/// <summary>I-13 structured transmission filter: normalization and verified catalog matching.</summary>
public sealed class VehicleTransmissionFilterTests
{
    private static readonly FakeClock Clock = new();

    [Theory]
    [InlineData("automatic", "automatic")]
    [InlineData(" Auto ", "automatic")]
    [InlineData("dual-clutch", "dual-clutch")]
    [InlineData("DCT", "dual-clutch")]
    [InlineData("manual", "manual")]
    [InlineData("single-speed", "single-speed")]
    [InlineData("8-speed automatic", null)]
    [InlineData("  ", null)]
    public void NormalizeKind_MapsSupportedKindsAndKeepsRawValuesHonest(string input, string? expected)
    {
        Assert.Equal(expected, VehicleTransmissionFilter.NormalizeKind(input));
    }

    [Theory]
    [InlineData("automatic", "8-speed automatic", true)]
    [InlineData("automatic", "9G-TRONIC", true)]
    [InlineData("automatic", "8-speed Tiptronic S", true)]
    [InlineData("automatic", "8-speed ZF", true)]
    [InlineData("automatic", "8-speed M Steptronic", false)]
    [InlineData("automatic", "7-speed PDK", false)]
    [InlineData("automatic", "single-speed", false)]
    [InlineData("dual-clutch", "8-speed M Steptronic", true)]
    [InlineData("dual-clutch", "7-speed PDK", true)]
    [InlineData("dual-clutch", "8-speed dual-clutch", true)]
    [InlineData("dual-clutch", "9G-TRONIC", false)]
    [InlineData("manual", "6-speed manual", true)]
    [InlineData("manual", "8-speed automatic", false)]
    [InlineData("single-speed", "single-speed", true)]
    [InlineData("single-speed", "8-speed automatic", false)]
    [InlineData("pdk", "7-speed PDK", true)]
    [InlineData("8-speed automatic", "8-speed automatic", true)]
    [InlineData("8-speed automatic", "9G-TRONIC", false)]
    public void Match_FiltersKnownKindsAndRawSubstringsHonestly(string filter, string transmission, bool expected)
    {
        var vehicle = VehicleWithTransmission(transmission);
        var predicate = VehicleTransmissionFilter.Match(filter).Compile();

        Assert.Equal(expected, predicate(vehicle));
    }

    private static Vehicle VehicleWithTransmission(string transmission)
    {
        var snapshot = new VehicleSnapshot(
            VehicleId: "bmw-m5-g90-2026",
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
            FuelType: "Petrol",
            Transmission: transmission,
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
            ProvenanceJson: "{}",
            VerificationStatus: "Unverified",
            Media: []);

        return Vehicle.Create(snapshot, Clock).Value;
    }
}
