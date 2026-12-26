using NetArchTest.Rules;
using Velora.Catalog.Domain.Brands;

namespace Velora.Architecture.Tests;

/// <summary>
/// Enforces the dependency rule from §8 of the roadmap:
/// Domain → nothing; Application → Domain; Infrastructure → Application; Api → Application.
/// </summary>
public sealed class LayerDependencyTests
{
    private static readonly System.Reflection.Assembly CatalogDomain = typeof(Brand).Assembly;
    private static readonly System.Reflection.Assembly CatalogApplication =
        typeof(Velora.Catalog.Application.Brands.CreateBrandCommand).Assembly;
    private static readonly System.Reflection.Assembly CatalogInfrastructure =
        typeof(Velora.Catalog.Infrastructure.CatalogDbContext).Assembly;
    private static readonly System.Reflection.Assembly BuildingBlocksDomain =
        typeof(Velora.BuildingBlocks.Domain.Entity<>).Assembly;

    private static readonly System.Reflection.Assembly CommerceDomain =
        typeof(Velora.Commerce.Domain.Listings.Listing).Assembly;

    private static readonly System.Reflection.Assembly CommerceApplication =
        typeof(Velora.Commerce.Application.Listings.SetListingPriceCommand).Assembly;

    private static readonly System.Reflection.Assembly CommerceInfrastructure =
        typeof(Velora.Commerce.Infrastructure.CommerceDbContext).Assembly;

    private static readonly System.Reflection.Assembly ContentDomain =
        typeof(Velora.Content.Domain.Articles.Article).Assembly;

    private static readonly System.Reflection.Assembly ContentApplication =
        typeof(Velora.Content.Application.Articles.CreateArticleCommand).Assembly;

    private static readonly System.Reflection.Assembly ContentInfrastructure =
        typeof(Velora.Content.Infrastructure.ContentDbContext).Assembly;

    private static readonly System.Reflection.Assembly PlatformDomain =
        typeof(Velora.Platform.Domain.FeatureFlags.FeatureFlag).Assembly;

    private static readonly System.Reflection.Assembly PlatformApplication =
        typeof(Velora.Platform.Application.FeatureFlags.UpdateFeatureFlagCommand).Assembly;

    private static readonly System.Reflection.Assembly PlatformInfrastructure =
        typeof(Velora.Platform.Infrastructure.PlatformDbContext).Assembly;

    [Fact]
    public void ContentDomain_DoesNotDependOnEfCoreOrOuterLayers()
    {
        var result = Types.InAssembly(ContentDomain)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.EntityFrameworkCore",
                "Velora.Content.Application",
                "Velora.Content.Infrastructure",
                "Velora.Content.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void ContentApplication_DoesNotDependOnInfrastructureOrApi()
    {
        var result = Types.InAssembly(ContentApplication)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Content.Infrastructure", "Velora.Content.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void ContentInfrastructure_DoesNotDependOnApi()
    {
        var result = Types.InAssembly(ContentInfrastructure)
            .ShouldNot()
            .HaveDependencyOn("Velora.Content.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void ContentModule_DoesNotDependOnCatalogOrPlatform()
    {
        var result = Types.InAssembly(ContentInfrastructure)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Catalog", "Velora.Platform")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
        var application = Types.InAssembly(ContentApplication)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Catalog", "Velora.Platform")
            .GetResult();
        Assert.True(application.IsSuccessful, Describe(application));
    }

    [Fact]
    public void PlatformDomain_DoesNotDependOnEfCoreOrOuterLayers()
    {
        var result = Types.InAssembly(PlatformDomain)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.EntityFrameworkCore",
                "Velora.Platform.Application",
                "Velora.Platform.Infrastructure",
                "Velora.Platform.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void PlatformApplication_DoesNotDependOnInfrastructureOrApi()
    {
        var result = Types.InAssembly(PlatformApplication)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Platform.Infrastructure", "Velora.Platform.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void PlatformInfrastructure_DoesNotDependOnApi()
    {
        var result = Types.InAssembly(PlatformInfrastructure)
            .ShouldNot()
            .HaveDependencyOn("Velora.Platform.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CommerceDomain_DoesNotDependOnEfCoreOrOuterLayers()
    {
        var result = Types.InAssembly(CommerceDomain)
            .ShouldNot()
            .HaveDependencyOnAny(
                "Microsoft.EntityFrameworkCore",
                "Velora.Commerce.Application",
                "Velora.Commerce.Infrastructure",
                "Velora.Commerce.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CommerceApplication_DoesNotDependOnInfrastructureOrApi()
    {
        var result = Types.InAssembly(CommerceApplication)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Commerce.Infrastructure", "Velora.Commerce.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CommerceInfrastructure_DoesNotDependOnApi()
    {
        var result = Types.InAssembly(CommerceInfrastructure)
            .ShouldNot()
            .HaveDependencyOn("Velora.Commerce.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CatalogDomain_DoesNotDependOnEfCore()
    {
        var result = Types.InAssembly(CatalogDomain)
            .ShouldNot()
            .HaveDependencyOn("Microsoft.EntityFrameworkCore")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CatalogDomain_DoesNotDependOnApplicationOrInfrastructure()
    {
        var result = Types.InAssembly(CatalogDomain)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Catalog.Application", "Velora.Catalog.Infrastructure", "Velora.Catalog.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CatalogApplication_DoesNotDependOnInfrastructureOrApi()
    {
        var result = Types.InAssembly(CatalogApplication)
            .ShouldNot()
            .HaveDependencyOnAny("Velora.Catalog.Infrastructure", "Velora.Catalog.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void CatalogInfrastructure_DoesNotDependOnApi()
    {
        var result = Types.InAssembly(CatalogInfrastructure)
            .ShouldNot()
            .HaveDependencyOn("Velora.Catalog.Api")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    [Fact]
    public void BuildingBlocksDomain_HasNoInfrastructureDependencies()
    {
        var result = Types.InAssembly(BuildingBlocksDomain)
            .ShouldNot()
            .HaveDependencyOnAny("Microsoft.EntityFrameworkCore", "Microsoft.AspNetCore")
            .GetResult();

        Assert.True(result.IsSuccessful, Describe(result));
    }

    private static string Describe(TestResult result) =>
        string.Join(Environment.NewLine, result.FailingTypeNames ?? []);
}
