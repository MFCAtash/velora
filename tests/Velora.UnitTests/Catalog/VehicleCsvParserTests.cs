using Velora.Catalog.Application.Vehicles;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleCsvParserTests
{
    private const string Header =
        "vehicle_id,brand_slug,brand_name,model_slug,model_name,generation,generation_year_from," +
        "trim_slug,trim_name,model_year,body_type,fuel_type,transmission,drivetrain," +
        "engine_description,engine_displacement_cc,power_hp,torque_nm,acceleration_0_100_s," +
        "top_speed_kph,availability_status,location,verification_status,specs_json,provenance_json";

    [Fact]
    public void Parse_ValidRow_BuildsSnapshotAndSpecs()
    {
        var csv = Header + "\n" +
            "\"test-car-2026\",bmw,BMW,m5,M5,G90,2026,m5,M5,2026,Sedan,Hybrid,8-speed,AWD," +
            "\"4.4L V8, twin-turbo\",4395,717,1000,3.5,305,InStock,,Unverified,,";

        var ok = VehicleCsvParser.TryParse(csv, out var parsed, out var error);

        Assert.True(ok, error);
        Assert.NotNull(parsed);
        var snapshot = Assert.Single(parsed!.Snapshots);
        Assert.Equal("test-car-2026", snapshot.VehicleId);
        Assert.Equal("4.4L V8, twin-turbo", snapshot.EngineDescription);
        Assert.Equal(717, snapshot.PowerHp);
        Assert.Contains("\"performance\"", snapshot.SpecsJson);
        Assert.Contains("\"power_hp\":717", snapshot.SpecsJson);
        Assert.Contains("\"source_name\":\"csv_import\"", snapshot.ProvenanceJson);
        Assert.Empty(parsed.Errors);
        Assert.Equal(1, parsed.TotalRows);
    }

    [Fact]
    public void Parse_HandlesCrlfAndEscapedQuotes()
    {
        var csv = Header + "\r\n" +
            "car-2,bmw,BMW,m5,M5,G90,2026,m5,M5,2026,Sedan,Hybrid,8-speed,AWD," +
            "\"Say \"\"fast\"\"\",4395,717,1000,3.5,305,InStock,,Unverified,,";

        var ok = VehicleCsvParser.TryParse(csv, out var parsed, out var error);

        Assert.True(ok, error);
        var snapshot = Assert.Single(parsed!.Snapshots);
        Assert.Equal("Say \"fast\"", snapshot.EngineDescription);
    }

    [Fact]
    public void Parse_MissingRequiredHeader_FailsWholeFile()
    {
        var csv = "vehicle_id,brand_slug\ncar-1,bmw";

        var ok = VehicleCsvParser.TryParse(csv, out var parsed, out var error);

        Assert.False(ok);
        Assert.Null(parsed);
        Assert.Contains("brand_name", error);
    }

    [Fact]
    public void Parse_CollectsRowErrors_WithoutAbortingFile()
    {
        var csv = Header + "\n" +
            "car-1,bmw,BMW,m5,M5,G90,2026,m5,M5,abc,Sedan,Hybrid,8-speed,AWD,,,,,,,,,,,\n" +
            "car-1,bmw,BMW,m5,M5,G90,2026,m5,M5,2026,Sedan,Hybrid,8-speed,AWD,,,,,,,,,,,\n" +
            ",bmw,BMW,m5,M5,G90,2026,m5,M5,2026,Sedan,Hybrid,8-speed,AWD,,,,,,,,,,,";

        var ok = VehicleCsvParser.TryParse(csv, out var parsed, out var error);

        Assert.True(ok, error);
        Assert.NotNull(parsed);
        Assert.Empty(parsed.Snapshots);
        Assert.Equal(3, parsed.TotalRows);
        Assert.Contains(parsed.Errors, e => e.Line == 2 && e.Message.Contains("model_year"));
        Assert.Contains(parsed.Errors, e => e.Line == 3 && e.Message.Contains("Duplicate"));
        Assert.Contains(parsed.Errors, e => e.Line == 4 && e.Message.Contains("vehicle_id is required"));
    }

    [Fact]
    public void Parse_SanitizesProvidedSpecsJson()
    {
        var csv = Header + "\n" +
            "car-9,bmw,BMW,m5,M5,G90,2026,m5,M5,2026,Sedan,Hybrid,8-speed,AWD,,,,,,,,,," +
            "\"{\"\"price\"\":123,\"\"vin\"\":\"\"X\"\",\"\"performance\"\":{\"\"power_hp\"\":1}}\",";

        var ok = VehicleCsvParser.TryParse(csv, out var parsed, out var error);

        Assert.True(ok, error);
        var snapshot = Assert.Single(parsed!.Snapshots);
        Assert.DoesNotContain("\"price\"", snapshot.SpecsJson);
        Assert.DoesNotContain("\"vin\"", snapshot.SpecsJson);
        Assert.Contains("\"power_hp\":1", snapshot.SpecsJson);
    }
}
