using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Domain;

namespace Velora.Api.Infrastructure;

/// <summary>
/// Content negotiation per RFC 9110: reads <c>Accept-Language</c>, picks a supported language
/// (route <c>/{lang}/...</c> is handled separately; this is the header fallback), exposes it on
/// <see cref="HttpContext.Items"/> as <c>"Culture"</c>, and echoes <c>Content-Language</c>.
/// i18n strings themselves come from <see cref="II18n"/>; no hardcoded user-facing strings.
/// </summary>
public sealed class LocalizationMiddleware(RequestDelegate next, II18n i18n)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var header = context.Request.Headers.AcceptLanguage.ToString();
        var routeLang = context.Request.RouteValues.TryGetValue("lang", out var lang) ? lang?.ToString() : null;

        var selected = !string.IsNullOrWhiteSpace(routeLang)
            ? routeLang!
            : AcceptLanguage.Negotiate(header, i18n.SupportedLanguages, i18n.DefaultLanguage);

        context.Items["Culture"] = selected;
        context.Response.Headers.ContentLanguage = selected;

        await next(context);
    }
}

public static class LocalizationMiddlewareExtensions
{
    public static IApplicationBuilder UseVeloraLocalization(this IApplicationBuilder app)
        => app.UseMiddleware<LocalizationMiddleware>();
}
