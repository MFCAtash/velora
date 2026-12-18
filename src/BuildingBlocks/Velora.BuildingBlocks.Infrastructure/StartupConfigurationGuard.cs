using Microsoft.Extensions.Configuration;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Fails fast when a non-development environment is configured with development defaults.
/// Keeps "it booted" from silently meaning "it is insecure". No secrets are read or logged.
/// </summary>
public static class StartupConfigurationGuard
{
    private const string DevPasswordMarker = "velora_dev";

    /// <summary>Returns human-readable problems; empty means the configuration is acceptable.</summary>
    public static IReadOnlyList<string> Validate(IConfiguration configuration, bool isDevelopment)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var problems = new List<string>();

        var catalog = configuration.GetConnectionString("Catalog");
        if (string.IsNullOrWhiteSpace(catalog))
        {
            problems.Add("ConnectionStrings:Catalog is required.");
        }

        if (isDevelopment)
        {
            return problems;
        }

        if (catalog?.Contains(DevPasswordMarker, StringComparison.OrdinalIgnoreCase) == true)
        {
            problems.Add("ConnectionStrings:Catalog still uses the development password; inject it from the secret manager.");
        }

        var origins = configuration.GetSection("Cors:AllowedOrigins").GetChildren()
            .Select(child => child.Value)
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .ToArray();

        if (origins.Length == 0)
        {
            problems.Add("Cors:AllowedOrigins must list the public SPA origins.");
        }

        foreach (var origin in origins)
        {
            if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
            {
                problems.Add($"Cors:AllowedOrigins entry '{origin}' must be an absolute https origin.");
            }
            else if (uri.Host is "localhost" or "127.0.0.1")
            {
                problems.Add($"Cors:AllowedOrigins entry '{origin}' points at localhost.");
            }
        }

        var allowedHosts = configuration["HostAllowlist:AllowedHosts"];
        if (string.IsNullOrWhiteSpace(allowedHosts) || allowedHosts == "*")
        {
            problems.Add("HostAllowlist:AllowedHosts must be restricted to the deployed host names.");
        }

        // A restricted AllowedHosts would activate the built-in filter, which has no /health
        // exemption and would reject ALB probes before HostAllowlistMiddleware can run.
        var builtInAllowedHosts = configuration["AllowedHosts"];
        if (!string.IsNullOrWhiteSpace(builtInAllowedHosts) && builtInAllowedHosts.Trim() != "*")
        {
            problems.Add("AllowedHosts must remain '*' (built-in filter disabled); use HostAllowlist:AllowedHosts instead.");
        }

        var otelEnabled = !bool.TryParse(configuration["Otel:Enabled"], out var enabled) || enabled;
        if (otelEnabled && string.IsNullOrWhiteSpace(configuration["Otel:Endpoint"]))
        {
            problems.Add("Otel:Endpoint is required when Otel:Enabled is true.");
        }

        return problems;
    }

    public static void ThrowIfInvalid(IConfiguration configuration, bool isDevelopment)
    {
        var problems = Validate(configuration, isDevelopment);
        if (problems.Count == 0)
        {
            return;
        }

        throw new InvalidOperationException(
            "Invalid production configuration:" + Environment.NewLine + "- " + string.Join(Environment.NewLine + "- ", problems));
    }
}
