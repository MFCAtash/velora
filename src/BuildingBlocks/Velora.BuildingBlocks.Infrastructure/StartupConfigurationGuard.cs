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

        if (Outbox.ConfigurableOutboxFailureInjector.IsEnabled(configuration))
        {
            problems.Add("Outbox:FailureInjection:Enabled must be false outside Development; it is a test/development hook.");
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

        // Transactional email is part of registration/password reset; a production host must not
        // start with an unconfigured relay and silently drop verification links.
        if (string.IsNullOrWhiteSpace(configuration["Email:Smtp:Host"]))
        {
            problems.Add("Email:Smtp:Host is required (inject it from configuration/secrets).");
        }

        var emailFrom = configuration["Email:FromAddress"];
        if (string.IsNullOrWhiteSpace(emailFrom)
            || !emailFrom.Contains('@')
            || emailFrom.EndsWith(".local", StringComparison.OrdinalIgnoreCase)
            || emailFrom.Contains("localhost", StringComparison.OrdinalIgnoreCase))
        {
            problems.Add("Email:FromAddress must be a valid non-local sender address.");
        }

        var emailBaseUrl = configuration["Email:PublicBaseUrl"];
        if (!Uri.TryCreate(emailBaseUrl, UriKind.Absolute, out var emailUri)
            || emailUri.Scheme != Uri.UriSchemeHttps
            || emailUri.Host is "localhost" or "127.0.0.1"
            || emailUri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase))
        {
            problems.Add("Email:PublicBaseUrl must be an absolute public https origin for verification/reset links.");
        }

        if (!int.TryParse(configuration["Email:Smtp:Port"], out var smtpPort) || smtpPort is < 1 or > 65535)
        {
            problems.Add("Email:Smtp:Port must be between 1 and 65535.");
        }

        var smtpUser = configuration["Email:Smtp:UserName"];
        var smtpPassword = configuration["Email:Smtp:Password"];
        if (string.IsNullOrWhiteSpace(smtpUser) != string.IsNullOrWhiteSpace(smtpPassword))
        {
            problems.Add("Email:Smtp:UserName and Email:Smtp:Password must be provided together.");
        }

        var smtpStartTls = bool.TryParse(configuration["Email:Smtp:UseStartTls"], out var useStartTls) && useStartTls;
        if (!string.IsNullOrWhiteSpace(smtpUser) && !smtpStartTls)
        {
            problems.Add("Email:Smtp:UseStartTls must be true when SMTP credentials are configured.");
        }

        // Outbox rows and MFA secrets are protected with Data Protection. Every API instance must
        // share one persistent key ring and one explicit application name (part of the purpose);
        // the per-process directory under the app base is dev-only.
        var dataProtectionKeysPath = configuration["DataProtection:KeysPath"];
        if (string.IsNullOrWhiteSpace(dataProtectionKeysPath) || !Path.IsPathRooted(dataProtectionKeysPath))
        {
            problems.Add("DataProtection:KeysPath must be an absolute path to the shared persistent key ring.");
        }

        if (string.IsNullOrWhiteSpace(configuration["DataProtection:ApplicationName"]))
        {
            problems.Add("DataProtection:ApplicationName must be set to the same explicit value on every API instance.");
        }

        // Media uploads must outlive the container filesystem and be served from private object
        // storage through the CDN (ADR-028). Local storage is Development/test only.
        var mediaProvider = configuration["Media:Provider"]?.Trim();
        if (!string.Equals(mediaProvider, "S3", StringComparison.OrdinalIgnoreCase))
        {
            problems.Add("Media:Provider must be S3 in non-development environments; local media storage is ephemeral.");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(configuration["Media:S3:Bucket"]))
            {
                problems.Add("Media:S3:Bucket is required when Media:Provider is S3.");
            }

            var mediaPublicBaseUrl = configuration["Media:S3:PublicBaseUrl"];
            if (!Uri.TryCreate(mediaPublicBaseUrl, UriKind.Absolute, out var mediaUri)
                || mediaUri.Scheme != Uri.UriSchemeHttps
                || mediaUri.Host is "localhost" or "127.0.0.1"
                || mediaUri.Host.EndsWith(".local", StringComparison.OrdinalIgnoreCase))
            {
                problems.Add("Media:S3:PublicBaseUrl must be an absolute public https origin for processed media.");
            }
        }

        // Session carts must be shared across API tasks in non-development environments.
        // The in-process store is Development/test only; production requires Redis with TLS.
        var cartProvider = configuration["Cart:Provider"]?.Trim();
        if (!string.Equals(cartProvider, "Redis", StringComparison.OrdinalIgnoreCase))
        {
            problems.Add("Cart:Provider must be Redis in non-development environments; the in-process cart store is per-instance.");
        }
        else
        {
            var redisConnection = configuration["Cart:Redis:ConnectionString"]?.Trim();
            if (string.IsNullOrWhiteSpace(redisConnection))
            {
                problems.Add("Cart:Redis:ConnectionString is required when Cart:Provider is Redis.");
            }
            else
            {
                if (redisConnection.Contains("localhost", StringComparison.OrdinalIgnoreCase)
                    || redisConnection.Contains("127.0.0.1", StringComparison.Ordinal))
                {
                    problems.Add("Cart:Redis:ConnectionString must point at the managed cache endpoint, not localhost.");
                }

                if (!HasRedisSslEnabled(redisConnection))
                {
                    problems.Add("Cart:Redis:ConnectionString must enable TLS (ssl=true) in non-development environments.");
                }
            }
        }

        return problems;
    }

    private static bool HasRedisSslEnabled(string connectionString) =>
        connectionString
            .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Any(token => token.Equals("ssl=true", StringComparison.OrdinalIgnoreCase));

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
