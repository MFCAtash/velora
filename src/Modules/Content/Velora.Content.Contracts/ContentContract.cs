namespace Velora.Content.Contracts;

/// <summary>Public readability contract shared by the Content API and clients (F6/6B).</summary>
public static class ContentContract
{
    public const string Module = "content";
    public const string ArticlesFeatureFlag = "content.articles";
    public const string OfflinePackFeatureFlag = "content.offline-pack";
    public const string DefaultLocale = "fa";
    public const string SupportedLocales = "fa,en";
}
