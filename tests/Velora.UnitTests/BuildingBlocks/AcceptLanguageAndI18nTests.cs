using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class AcceptLanguageAndI18nTests
{
    [Fact]
    public void Parses_quality_and_orders()
    {
        var ranges = AcceptLanguage.Parse("en;q=0.5, fa;q=1.0, *;q=0.1");
        Assert.Equal("fa", ranges[0].Language);
        Assert.Equal(1.0, ranges[0].Quality);
        Assert.Equal("en", ranges[1].Language);
    }

    [Fact]
    public void Negotiates_supported_with_primary_fallback()
    {
        var supported = new[] { "fa", "en", "ar" };
        Assert.Equal("fa", AcceptLanguage.Negotiate("fa-IR,fa;q=0.9,en;q=0.8", supported, "fa"));
        Assert.Equal("en", AcceptLanguage.Negotiate("en-US", supported, "fa"));
        Assert.Equal("fa", AcceptLanguage.Negotiate("zz", supported, "fa"));
        Assert.Equal("fa", AcceptLanguage.Negotiate(null, supported, "fa"));
        Assert.Equal("ar", AcceptLanguage.Negotiate("ar", supported, "fa"));
    }

    [Fact]
    public void I18n_translates_with_fallback_and_args()
    {
        var i18n = new InMemoryI18n("fa", ["fa", "en"]);
        i18n.Set("fa", "welcome", "سلام {name}");
        i18n.Set("en", "welcome", "Hello {name}");

        Assert.Equal("Hello Ada", i18n.Translate("welcome", "en", new Dictionary<string, string> { ["name"] = "Ada" }));
        Assert.Equal("سلام Ada", i18n.Translate("welcome", "fa", new Dictionary<string, string> { ["name"] = "Ada" }));
        Assert.Equal("missing.key", i18n.Translate("missing.key", "en")); // fallback to key
        Assert.Equal("سلام X", i18n.Translate("welcome", "fr-FR", new Dictionary<string, string> { ["name"] = "X" })); // unknown lang -> default fa
    }
}
