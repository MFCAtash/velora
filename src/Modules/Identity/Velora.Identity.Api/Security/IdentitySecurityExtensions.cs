using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Velora.BuildingBlocks.Application;

namespace Velora.Identity.Api.Security;

/// <summary>
/// ASP.NET Core authn/z + antiforgery + RBAC + object-level + hardening (P4).
/// Cookie HttpOnly + Secure + SameSite; no token in URL/body; uniform auth errors.
/// </summary>
public static class IdentitySecurityExtensions
{
    /// <param name="secureCookies">
    /// Production keeps `Always` (TLS-only). Local HTTP development and the browser E2E preview
    /// pass <c>false</c> so the auth/CSRF cookies are actually stored over plain HTTP instead of
    /// being dropped by the browser; HTTPS requests still receive `Secure` cookies via `SameAsRequest`.
    /// </param>
    public static IServiceCollection AddVeloraIdentityAuth(this IServiceCollection services, bool secureCookies = true)
    {
        var cookieSecurePolicy = secureCookies ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpContextCurrentUser>();
        services.AddScoped<ObjectLevelAuthorization>();
        // Shared contract consumed by Catalog/Commerce/Inventory endpoints; same instance as the
        // concrete service so there is one role-resolution implementation.
        services.AddScoped<IResourceAuthorization>(sp => sp.GetRequiredService<ObjectLevelAuthorization>());
        services.AddSingleton<IAuditSink, NullAuditSink>();
        // Ambient actor/correlation for the automatic change audit (ADR-019). Overrides the
        // BuildingBlocks default (NullAuditContext) for web hosts.
        services.AddScoped<IAuditContext, HttpAuditContext>();

        services
            .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options =>
            {
                options.Cookie.Name = "velora.auth";
                options.Cookie.HttpOnly = true;
                options.Cookie.SecurePolicy = cookieSecurePolicy;
                options.Cookie.SameSite = SameSiteMode.Strict;
                options.Cookie.IsEssential = true;
                options.SlidingExpiration = true;
                options.ExpireTimeSpan = TimeSpan.FromMinutes(30);
                // Uniform 401/403 (no enumeration / no redirect leak for API).
                options.Events.OnRedirectToLogin = ctx =>
                {
                    ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };
                options.Events.OnRedirectToAccessDenied = ctx =>
                {
                    ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                };
            });

        services.AddAuthorization(Policies.Register);
        services.TryAddSingleton(TimeProvider.System);
        // AddAuthorization already registers a pass-through IAuthorizationHandler; a plain
        // TryAddSingleton would be skipped and leave Velora.StepUp without any handler.
        services.TryAddEnumerable(ServiceDescriptor.Singleton<IAuthorizationHandler, StepUpAuthorizationHandler>());

        // Real antiforgery (P4): cookie token + header; required on unsafe verbs.
        services.AddAntiforgery(options =>
        {
            options.HeaderName = "X-CSRF-TOKEN";
            options.Cookie.Name = "velora.csrf";
            options.Cookie.HttpOnly = true;
            options.Cookie.SecurePolicy = cookieSecurePolicy;
            options.Cookie.SameSite = SameSiteMode.Strict;
        });

        return services;
    }

    public static IApplicationBuilder UseVeloraIdentityAuth(this IApplicationBuilder app) =>
        app.UseAuthentication().UseAuthorization();
}
