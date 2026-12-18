using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;

namespace Velora.BuildingBlocks.Api;

/// <summary>
/// Parsed host allowlist from <c>HostAllowlist:AllowedHosts</c>. Entries are semicolon-separated
/// host names; a leading <c>*.</c> matches subdomains, and a bare <c>*</c> (or an empty list)
/// allows any host, matching the ASP.NET Core host-filtering conventions.
/// </summary>
public sealed class HostAllowlistOptions
{
    public HostAllowlistOptions(IEnumerable<string> allowedHosts)
    {
        ArgumentNullException.ThrowIfNull(allowedHosts);

        AllowedHosts = allowedHosts
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Select(value => value.Trim())
            .ToArray();
    }

    public IReadOnlyList<string> AllowedHosts { get; }

    public bool AllowsAnyHost => AllowedHosts.Count == 0 || AllowedHosts.Contains("*", StringComparer.Ordinal);

    /// <summary>Parses the configuration value (semicolon-separated, <c>*</c> when missing).</summary>
    public static HostAllowlistOptions Parse(string? configured) =>
        new((configured ?? "*").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

    public bool IsAllowed(HostString host)
    {
        if (AllowsAnyHost)
        {
            return true;
        }

        if (!host.HasValue || string.IsNullOrWhiteSpace(host.Host))
        {
            return false;
        }

        var hostName = host.Host.TrimEnd('.');
        var hostValue = host.Value.TrimEnd('.');

        foreach (var allowed in AllowedHosts)
        {
            var normalized = allowed.TrimEnd('.');
            if (normalized.StartsWith("*.", StringComparison.Ordinal))
            {
                var suffix = normalized[1..];
                if (hostName.Length > suffix.Length && hostName.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
            }
            else if (string.Equals(hostName, normalized, StringComparison.OrdinalIgnoreCase)
                     || string.Equals(hostValue, normalized, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }
        }

        return false;
    }
}

/// <summary>
/// Host-header allowlist with one deliberate exception: <c>/health/*</c> answers any Host.
/// ALB health checks send the target's private IP as the Host header, which cannot be listed
/// in the allowlist, and the built-in host filter has no path-level exemption. Replacing
/// it here lets the API keep a strict allowlist while the target group requires exactly 200.
/// </summary>
public sealed class HostAllowlistMiddleware(RequestDelegate next, HostAllowlistOptions options)
{
    public const string HealthPathPrefix = "/health";

    public Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);

        if (context.Request.Path.StartsWithSegments(HealthPathPrefix, StringComparison.OrdinalIgnoreCase)
            || options.IsAllowed(context.Request.Host))
        {
            return next(context);
        }

        // Status-code pages turn this empty 400 into the shared RFC 9457 problem response.
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        return Task.CompletedTask;
    }
}

public static class HostAllowlistMiddlewareExtensions
{
    public static IApplicationBuilder UseVeloraHostAllowlist(this IApplicationBuilder app)
        => app.UseMiddleware<HostAllowlistMiddleware>();
}
