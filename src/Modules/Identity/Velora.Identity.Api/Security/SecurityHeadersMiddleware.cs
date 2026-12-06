using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace Velora.Identity.Api.Security;

/// <summary>Adds secure HTTP response headers (CSP, HSTS, anti-clickjacking, nosniff, referrer, permissions). §P4.</summary>
public sealed class SecurityHeadersMiddleware(RequestDelegate next, string contentSecurityPolicy)
{
    public async Task Invoke(HttpContext context)
    {
        var headers = context.Response.Headers;
        headers.XContentTypeOptions = "nosniff";
        headers.XFrameOptions = "DENY";
        headers["Referrer-Policy"] = "no-referrer";
        headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=(), payment=()";
        headers.ContentSecurityPolicy = contentSecurityPolicy;
        headers.StrictTransportSecurity = "max-age=63072000; includeSubDomains; preload";
        headers.Remove("Server");
        headers.Remove("X-Powered-By");

        await next(context);
    }
}

public static class SecurityHeadersMiddlewareExtensions
{
    public const string DefaultContentSecurityPolicy =
        "default-src 'self'; img-src 'self' data: https:; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
        "connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

    public static IApplicationBuilder UseVeloraSecurityHeaders(
        this IApplicationBuilder app,
        string? contentSecurityPolicy = null) =>
        app.UseMiddleware<SecurityHeadersMiddleware>(contentSecurityPolicy ?? DefaultContentSecurityPolicy);
}
