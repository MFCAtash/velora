using Velora.Inventory.Domain;
using Velora.UnitTests.Fakes;

namespace Velora.UnitTests.Inventory;

public sealed class StockItemConcurrencyTests
{
    private static readonly FakeClock Clock = new();

    [Fact]
    public void Last_Unit_Can_Only_Be_Reserved_Once_When_Applied_Serially()
    {
        var stock = StockItem.Create("bmw-m5-g90-2026", null, "US-WEST", 1, Clock).Value;

        var first = stock.Reserve("reservation:a", Clock);
        var second = stock.Reserve("reservation:b", Clock);

        Assert.True(first.IsSuccess);
        Assert.True(second.IsFailure); // no unit available
        Assert.Equal(0, stock.QuantityAvailable);
        Assert.Equal(StockStatus.Reserved, stock.Status);
        Assert.Equal("stock.insufficient", second.Error.Code);
    }

    [Fact]
    public void Reserve_Then_Release_Restores_Unit()
    {
        var stock = StockItem.Create("tesla-model-3-performance-2026", null, "EU", 1, Clock).Value;
        stock.Reserve("r", Clock);
        stock.Release("release", Clock);

        Assert.Equal(1, stock.QuantityAvailable);
        Assert.Equal(StockStatus.Available, stock.Status);
        Assert.Equal(2, stock.Movements.Count);
    }

    [Fact]
    public void Adjust_Cannot_Go_Negative()
    {
        var stock = StockItem.Create("x", null, "L", 1, Clock).Value;
        var result = stock.Adjust(-2, "bad", Clock);
        Assert.True(result.IsFailure);
        Assert.Equal(1, stock.QuantityAvailable);
    }

    [Fact]
    public void Vin_Is_Stored_Only_As_Ciphertext_And_Never_Required()
    {
        var stock = StockItem.Create("x", "encrypted-blob", "L", 1, Clock).Value;
        Assert.Equal("encrypted-blob", stock.VinEncrypted);
    }
}
