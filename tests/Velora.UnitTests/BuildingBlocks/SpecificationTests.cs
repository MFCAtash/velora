using Velora.BuildingBlocks.Domain;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class SpecificationTests
{
    private sealed record Car(string Brand, int Year, decimal Price);

    private sealed class BrandIs(string brand) : Specification<Car>
    {
        public override System.Linq.Expressions.Expression<Func<Car, bool>> Criteria => c => c.Brand == brand;
    }

    private sealed class YearAtLeast(int year) : Specification<Car>
    {
        public override System.Linq.Expressions.Expression<Func<Car, bool>> Criteria => c => c.Year >= year;
    }

    [Fact]
    public void And_combines_predicates()
    {
        var spec = new BrandIs("BMW").And(new YearAtLeast(2024));
        Assert.True(spec.IsSatisfiedBy(new Car("BMW", 2025, 1)));
        Assert.False(spec.IsSatisfiedBy(new Car("BMW", 2020, 1)));
        Assert.False(spec.IsSatisfiedBy(new Car("Audi", 2025, 1)));
    }

    [Fact]
    public void Or_combines_predicates()
    {
        var spec = new BrandIs("BMW").Or(new BrandIs("Audi"));
        Assert.True(spec.IsSatisfiedBy(new Car("Audi", 2020, 1)));
        Assert.True(spec.IsSatisfiedBy(new Car("BMW", 2020, 1)));
        Assert.False(spec.IsSatisfiedBy(new Car("Toyota", 2020, 1)));
    }

    [Fact]
    public void Not_negates_predicate()
    {
        var spec = new BrandIs("BMW").Not();
        Assert.False(spec.IsSatisfiedBy(new Car("BMW", 2025, 1)));
        Assert.True(spec.IsSatisfiedBy(new Car("Audi", 2025, 1)));
    }

    [Fact]
    public void Criteria_is_translatable_expression()
    {
        var spec = new BrandIs("BMW").And(new YearAtLeast(2024));
        var compiled = spec.Criteria.Compile();
        Assert.True(compiled(new Car("BMW", 2026, 1)));
    }
}
