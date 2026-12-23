using Microsoft.Extensions.Configuration;
using Velora.BuildingBlocks.Infrastructure;

namespace Velora.UnitTests.BuildingBlocks;

public sealed class StartupConfigurationGuardTests
{
    private static IConfiguration Build(params (string Key, string? Value)[] values)
        => new ConfigurationBuilder()
            .AddInMemoryCollection(values.Select(v => new KeyValuePair<string, string?>(v.Key, v.Value)))
            .Build();

    private static (string Key, string? Value)[] ProductionValues() =>
    [
        ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
        ("Cors:AllowedOrigins:0", "https://velora.example"),
        ("HostAllowlist:AllowedHosts", "velora.example"),
        ("Otel:Enabled", "true"),
        ("Otel:Endpoint", "http://otel-collector:4317"),
        ("Email:Smtp:Host", "smtp.example.com"),
        ("Email:Smtp:Port", "587"),
        ("Email:Smtp:UseStartTls", "true"),
        ("Email:Smtp:UserName", "velora"),
        ("Email:Smtp:Password", "secret"),
        ("Email:FromAddress", "no-reply@velora.example"),
        ("Email:PublicBaseUrl", "https://velora.example"),
        ("DataProtection:KeysPath", "/var/velora/dp-keys"),
        ("DataProtection:ApplicationName", "Velora"),
        ("Media:Provider", "S3"),
        ("Media:S3:Bucket", "velora-prod-media-123456789012"),
        ("Media:S3:Region", "eu-central-1"),
        ("Media:S3:PublicBaseUrl", "https://d111111abcdef8.cloudfront.net"),
        ("Cart:Provider", "Redis"),
        ("Cart:Redis:ConnectionString", "velora-staging-redis.example.cache.amazonaws.com:6379,ssl=true,abortConnect=false"),
    ];

    private static IConfiguration ValidProduction() => Build(ProductionValues());

    private static IConfiguration ProductionWith(params (string Key, string? Value)[] overrides)
    {
        var map = overrides.ToDictionary(o => o.Key, o => o.Value);
        return Build(ProductionValues()
            .Select(v => map.TryGetValue(v.Key, out var overridden) ? (v.Key, overridden) : v)
            .ToArray());
    }

    [Fact]
    public void Development_is_allowed_with_only_a_connection_string()
    {
        var config = Build(("ConnectionStrings:Catalog", "Host=localhost;Database=velora;Username=velora;Password=velora_dev"));

        Assert.Empty(StartupConfigurationGuard.Validate(config, isDevelopment: true));
    }

    [Fact]
    public void Valid_production_configuration_passes()
    {
        Assert.Empty(StartupConfigurationGuard.Validate(ValidProduction(), isDevelopment: false));
    }

    [Fact]
    public void Missing_connection_string_is_always_reported()
    {
        var problems = StartupConfigurationGuard.Validate(Build(), isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("ConnectionStrings:Catalog", StringComparison.Ordinal));
    }

    [Fact]
    public void Development_password_is_rejected_in_production()
    {
        var config = Build(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=velora_dev"),
            ("Cors:AllowedOrigins:0", "https://velora.example"),
            ("HostAllowlist:AllowedHosts", "velora.example"),
            ("Otel:Enabled", "false"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("development password", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void Http_and_localhost_origins_are_rejected_in_production()
    {
        var config = Build(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
            ("Cors:AllowedOrigins:0", "http://localhost:5173"),
            ("HostAllowlist:AllowedHosts", "velora.example"),
            ("Otel:Enabled", "false"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("https", StringComparison.Ordinal));
        Assert.Contains(problems, p => p.Contains("localhost", StringComparison.Ordinal));
    }

    [Fact]
    public void Wildcard_allowed_hosts_is_rejected_in_production()
    {
        var config = Build(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
            ("Cors:AllowedOrigins:0", "https://velora.example"),
            ("HostAllowlist:AllowedHosts", "*"),
            ("Otel:Enabled", "false"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("HostAllowlist:AllowedHosts", StringComparison.Ordinal));
    }

    [Fact]
    public void Restricted_builtin_allowed_hosts_is_rejected_in_production()
    {
        var config = Build(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
            ("Cors:AllowedOrigins:0", "https://velora.example"),
            ("HostAllowlist:AllowedHosts", "velora.example"),
            ("AllowedHosts", "velora.example"),
            ("Otel:Enabled", "false"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("AllowedHosts", StringComparison.Ordinal));
    }

    [Fact]
    public void Telemetry_enabled_without_endpoint_is_rejected()
    {
        var config = Build(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
            ("Cors:AllowedOrigins:0", "https://velora.example"),
            ("HostAllowlist:AllowedHosts", "velora.example"),
            ("Otel:Enabled", "true"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("Otel:Endpoint", StringComparison.Ordinal));
    }

    [Fact]
    public void Local_sender_and_credentials_without_starttls_are_rejected_in_production()
    {
        var problems = StartupConfigurationGuard.Validate(
            ProductionWith(
                ("Email:FromAddress", "no-reply@velora.local"),
                ("Email:Smtp:UseStartTls", "false")),
            isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("Email:FromAddress", StringComparison.Ordinal));
        Assert.Contains(problems, p => p.Contains("Email:Smtp:UseStartTls", StringComparison.Ordinal));
    }

    [Fact]
    public void Missing_email_configuration_is_rejected_in_production()
    {
        var config = Build(
            ("ConnectionStrings:Catalog", "Host=db;Database=velora;Username=velora;Password=Strong!Pass"),
            ("Cors:AllowedOrigins:0", "https://velora.example"),
            ("HostAllowlist:AllowedHosts", "velora.example"),
            ("Otel:Enabled", "false"));

        var problems = StartupConfigurationGuard.Validate(config, isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("Email:Smtp:Host", StringComparison.Ordinal));
        Assert.Contains(problems, p => p.Contains("Email:PublicBaseUrl", StringComparison.Ordinal));
        Assert.Contains(problems, p => p.Contains("Email:Smtp:Port", StringComparison.Ordinal));
    }

    [Fact]
    public void Missing_or_relative_data_protection_key_path_is_rejected_in_production()
    {
        var missing = StartupConfigurationGuard.Validate(
            ProductionWith(("DataProtection:KeysPath", "")),
            isDevelopment: false);
        var relative = StartupConfigurationGuard.Validate(
            ProductionWith(("DataProtection:KeysPath", "dp-keys")),
            isDevelopment: false);

        Assert.Contains(missing, p => p.Contains("DataProtection:KeysPath", StringComparison.Ordinal));
        Assert.Contains(relative, p => p.Contains("DataProtection:KeysPath", StringComparison.Ordinal));
    }

    [Fact]
    public void Missing_data_protection_application_name_is_rejected_in_production()
    {
        var problems = StartupConfigurationGuard.Validate(
            ProductionWith(("DataProtection:ApplicationName", "")),
            isDevelopment: false);

        Assert.Contains(problems, p => p.Contains("DataProtection:ApplicationName", StringComparison.Ordinal));
    }

    [Fact]
    public void Local_or_missing_media_provider_is_rejected_in_production()
    {
        var missing = StartupConfigurationGuard.Validate(
            ProductionWith(("Media:Provider", "")),
            isDevelopment: false);
        var local = StartupConfigurationGuard.Validate(
            ProductionWith(("Media:Provider", "Local")),
            isDevelopment: false);

        Assert.Contains(missing, p => p.Contains("Media:Provider", StringComparison.Ordinal));
        Assert.Contains(local, p => p.Contains("Media:Provider", StringComparison.Ordinal));
    }

    [Fact]
    public void S3_media_bucket_and_public_https_origin_are_required_in_production()
    {
        var missingBucket = StartupConfigurationGuard.Validate(
            ProductionWith(("Media:S3:Bucket", "")),
            isDevelopment: false);
        var httpOrigin = StartupConfigurationGuard.Validate(
            ProductionWith(("Media:S3:PublicBaseUrl", "http://localhost:9000/velora-media")),
            isDevelopment: false);

        Assert.Contains(missingBucket, p => p.Contains("Media:S3:Bucket", StringComparison.Ordinal));
        Assert.Contains(httpOrigin, p => p.Contains("Media:S3:PublicBaseUrl", StringComparison.Ordinal));
    }

    [Fact]
    public void Memory_or_missing_cart_provider_is_rejected_in_production()
    {
        var missing = StartupConfigurationGuard.Validate(
            ProductionWith(("Cart:Provider", "")),
            isDevelopment: false);
        var memory = StartupConfigurationGuard.Validate(
            ProductionWith(("Cart:Provider", "Memory")),
            isDevelopment: false);

        Assert.Contains(missing, p => p.Contains("Cart:Provider", StringComparison.Ordinal));
        Assert.Contains(memory, p => p.Contains("Cart:Provider", StringComparison.Ordinal));
    }

    [Fact]
    public void Redis_cart_requires_connection_and_tls_without_localhost_in_production()
    {
        var missing = StartupConfigurationGuard.Validate(
            ProductionWith(("Cart:Redis:ConnectionString", "")),
            isDevelopment: false);
        var localhost = StartupConfigurationGuard.Validate(
            ProductionWith(("Cart:Redis:ConnectionString", "localhost:6379,ssl=true,abortConnect=false")),
            isDevelopment: false);
        var plaintext = StartupConfigurationGuard.Validate(
            ProductionWith(("Cart:Redis:ConnectionString", "redis.example.com:6379,abortConnect=false")),
            isDevelopment: false);

        Assert.Contains(missing, p => p.Contains("Cart:Redis:ConnectionString", StringComparison.Ordinal));
        Assert.Contains(localhost, p => p.Contains("managed cache endpoint", StringComparison.Ordinal));
        Assert.Contains(plaintext, p => p.Contains("ssl=true", StringComparison.Ordinal));
    }

    [Fact]
    public void ThrowIfInvalid_aggregates_all_problems()
    {
        var exception = Assert.Throws<InvalidOperationException>(
            () => StartupConfigurationGuard.ThrowIfInvalid(Build(), isDevelopment: false));

        Assert.Contains("ConnectionStrings:Catalog", exception.Message, StringComparison.Ordinal);
        Assert.Contains("Cors:AllowedOrigins", exception.Message, StringComparison.Ordinal);
    }
}
