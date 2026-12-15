using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Domain.Vehicles;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleSpecificationsTests
{
    private static readonly FakeClock Clock = new();
    private static readonly Guid TrimYearId = Guid.NewGuid();
    private static readonly Guid DefinitionId = Guid.NewGuid();

    [Fact]
    public void Definition_Creates_WithGroupAndNormalizedUnit()
    {
        var result = SpecificationDefinition.Create(
            " Performance.Power_HP ", SpecificationValueType.Numeric, " HP ", 1, Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal("performance.power_hp", result.Value.Code);
        Assert.Equal("performance", result.Value.Group);
        Assert.Equal("hp", result.Value.UnitCode);
        Assert.Equal(1, result.Value.SortOrder);
    }

    [Theory]
    [InlineData("performance..power_hp")]
    [InlineData("1performance.power_hp")]
    [InlineData("performance.power-hp")]
    public void Definition_RejectsInvalidCode(string code)
    {
        var result = SpecificationDefinition.Create(code, SpecificationValueType.Numeric, null, 0, Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("specification_definition.code.invalid", result.Error.Code);
    }

    [Fact]
    public void Definition_RejectsEmptyCode()
    {
        var result = SpecificationDefinition.Create("", SpecificationValueType.Numeric, null, 0, Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("specification_definition.code.empty", result.Error.Code);
    }

    [Fact]
    public void Specification_CreateNumeric_DefaultsMarketGlobal()
    {
        var result = VehicleSpecification.Create(
            TrimYearId,
            DefinitionId,
            SpecificationValueType.Numeric,
            null,
            717m,
            null,
            null,
            "hp",
            "Official catalog",
            null,
            SpecificationVerificationStatus.Unverified,
            null,
            Clock);

        Assert.True(result.IsSuccess);
        Assert.Equal(VehicleSpecification.MarketGlobal, result.Value.MarketCode);
        Assert.Equal(717m, result.Value.NumericValue);
        Assert.Null(result.Value.TextValue);
        Assert.Null(result.Value.BooleanValue);
    }

    [Fact]
    public void Specification_RejectsValueTypeMismatch()
    {
        var result = VehicleSpecification.Create(
            TrimYearId,
            DefinitionId,
            SpecificationValueType.Numeric,
            "GLOBAL",
            null,
            "717",
            null,
            "hp",
            null,
            null,
            SpecificationVerificationStatus.Unverified,
            null,
            Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_specification.value.type_mismatch", result.Error.Code);
    }

    [Fact]
    public void Specification_Verified_RequiresSourceAndTimestamp()
    {
        var incomplete = VehicleSpecification.Create(
            TrimYearId,
            DefinitionId,
            SpecificationValueType.Numeric,
            "GLOBAL",
            717m,
            null,
            null,
            "hp",
            "Official catalog",
            null,
            SpecificationVerificationStatus.Verified,
            null,
            Clock);

        Assert.True(incomplete.IsFailure);
        Assert.Equal("vehicle_specification.verification.incomplete", incomplete.Error.Code);

        var complete = VehicleSpecification.Create(
            TrimYearId,
            DefinitionId,
            SpecificationValueType.Numeric,
            "GLOBAL",
            717m,
            null,
            null,
            "hp",
            "Official catalog",
            "https://example.invalid/bmw-m5",
            SpecificationVerificationStatus.Verified,
            Clock.UtcNow,
            Clock);

        Assert.True(complete.IsSuccess);
        Assert.Equal(SpecificationVerificationStatus.Verified, complete.Value.VerificationStatus);
    }

    [Fact]
    public void Specification_Unverified_MustNotCarryTimestamp()
    {
        var result = VehicleSpecification.Create(
            TrimYearId,
            DefinitionId,
            SpecificationValueType.Text,
            "GLOBAL",
            null,
            "4.4L V8",
            null,
            null,
            "Catalog",
            null,
            SpecificationVerificationStatus.Unverified,
            Clock.UtcNow,
            Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_specification.verification.timestamp_forbidden", result.Error.Code);
    }

    [Fact]
    public void Specification_RejectsInvalidMarket()
    {
        var result = VehicleSpecification.Create(
            TrimYearId,
            DefinitionId,
            SpecificationValueType.Numeric,
            "eu west!",
            1m,
            null,
            null,
            null,
            null,
            null,
            SpecificationVerificationStatus.Unverified,
            null,
            Clock);

        Assert.True(result.IsFailure);
        Assert.Equal("vehicle_specification.market.invalid", result.Error.Code);
    }

    [Theory]
    [InlineData("performance.power_hp", "hp")]
    [InlineData("performance.power_kw", "kw")]
    [InlineData("engine.displacement_cc", "cc")]
    [InlineData("efficiency.consumption_l_100km", "l/100km")]
    [InlineData("efficiency.consumption_kwh_100km", "kwh/100km")]
    [InlineData("efficiency.battery_kwh", "kwh")]
    [InlineData("efficiency.co2_g_km", "g/km")]
    [InlineData("performance.acceleration_0_100_s", "s")]
    [InlineData("capacity.cargo_l", "l")]
    [InlineData("dimensions.weight_kg", "kg")]
    [InlineData("capacity.doors", null)]
    [InlineData("engine.description", null)]
    public void Units_AreInferedFromCodeSuffix(string code, string? expected)
    {
        Assert.Equal(expected, SpecificationUnits.InferFor(code));
    }

    [Fact]
    public void Parser_FlattensSpecSectionsAndSkipsExcludedOrArrays()
    {
        const string json = """
            {
              "vehicle_id": "x",
              "brand": { "slug": "bmw" },
              "body_type": "Sedan",
              "media": [{ "file": "/media/x.jpg" }],
              "availability": { "status": "InStock" },
              "provenance": { "verification_status": "Unverified" },
              "engine": { "description": "V8", "displacement_cc": 4395 },
              "performance": { "power_hp": 717, "power_kw": null, "tags": ["a"] },
              "dimensions": { "nested": { "length_mm": 5096 } },
              "features": [{ "name": "laser" }]
            }
            """;

        var leaves = VehicleSpecLeafParser.Flatten(json);

        Assert.Contains(leaves, leaf => leaf.Code == "engine.description" && leaf.Kind == VehicleSpecLeafKind.JsonString);
        Assert.Contains(leaves, leaf => leaf.Code == "engine.displacement_cc" && leaf.Kind == VehicleSpecLeafKind.JsonNumber);
        Assert.Contains(leaves, leaf => leaf.Code == "performance.power_kw" && leaf.Kind == VehicleSpecLeafKind.JsonNull);
        Assert.Contains(leaves, leaf => leaf.Code == "dimensions.nested.length_mm");
        Assert.DoesNotContain(leaves, leaf => leaf.Code.StartsWith("brand", StringComparison.Ordinal));
        Assert.DoesNotContain(leaves, leaf => leaf.Code.StartsWith("media", StringComparison.Ordinal));
        Assert.DoesNotContain(leaves, leaf => leaf.Code.StartsWith("features", StringComparison.Ordinal));
        Assert.DoesNotContain(leaves, leaf => leaf.Code.StartsWith("performance.tags", StringComparison.Ordinal));
    }
}
