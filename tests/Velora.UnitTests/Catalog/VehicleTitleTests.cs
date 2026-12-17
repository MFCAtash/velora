using Velora.Catalog.Application.Vehicles;

namespace Velora.UnitTests.Catalog;

public sealed class VehicleTitleTests
{
    [Theory]
    [InlineData("BMW", "M5", "M5", "BMW M5")]
    [InlineData("Porsche", "911 GT3 RS", "GT3 RS", "Porsche 911 GT3 RS")]
    [InlineData("BMW", "M5", null, "BMW M5")]
    [InlineData("BMW", "M5", "  ", "BMW M5")]
    [InlineData("Mercedes-Maybach", "GLS 600", "Maybach GLS 600", "Mercedes-Maybach GLS 600")]
    public void Build_SkipsPartsAlreadyContainedInTheTitle(string brand, string model, string? trim, string expected)
    {
        Assert.Equal(expected, VehicleTitle.Build(brand, model, trim));
    }
}
