using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Amazon.Runtime;
using Amazon.S3;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.Identity.Application;
using Velora.Identity.Infrastructure;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// Boots the real host against a disposable per-test-class PostgreSQL database.
/// Tests are skipped unless <c>VELORA_TEST_DB</c> is set (CI and local compose provide it).
/// </summary>
public sealed class VeloraApiFactory : WebApplicationFactory<Program>
{
    public const string ConnectionStringVariable = "VELORA_TEST_DB";

    private readonly bool _disableRateLimitingForTests;
    private readonly Type _testClassType;
    private readonly string _connectionString;
    private readonly string _mediaScanMode;
    private readonly bool _requirePublishedForPublicReads;
    private readonly int? _candidateCap;
    private readonly S3MediaTestSettings? _s3Media;
    private readonly string? _cartRedisConnectionString;
    private readonly TimeProvider? _timeProvider;

    public VeloraApiFactory() : this(disableRateLimitingForTests: true, testClassType: typeof(VeloraApiFactory), mediaScanMode: "unavailable")
    {
    }

    private VeloraApiFactory(
        bool disableRateLimitingForTests,
        Type testClassType,
        string mediaScanMode,
        bool requirePublishedForPublicReads = false,
        int? candidateCap = null,
        S3MediaTestSettings? s3Media = null,
        string? cartRedisConnectionString = null,
        TimeProvider? timeProvider = null)
    {
        _disableRateLimitingForTests = disableRateLimitingForTests;
        _testClassType = testClassType;
        _connectionString = ConnectionStringFor(testClassType);
        _mediaScanMode = mediaScanMode;
        _requirePublishedForPublicReads = requirePublishedForPublicReads;
        _candidateCap = candidateCap;
        _s3Media = s3Media;
        _cartRedisConnectionString = cartRedisConnectionString;
        _timeProvider = timeProvider;
    }

    public static VeloraApiFactory CreateForTestClass(Type testClassType) =>
        new(disableRateLimitingForTests: true, testClassType, mediaScanMode: "unavailable");

    /// <summary>B-06 media tests choose a deterministic scanner outcome (clean/infected/unavailable).</summary>
    public static VeloraApiFactory CreateForTestClass(Type testClassType, string mediaScanMode) =>
        new(disableRateLimitingForTests: true, testClassType, mediaScanMode);

    public static VeloraApiFactory CreateWithProductionRateLimits(Type testClassType) =>
        new(disableRateLimitingForTests: false, testClassType, mediaScanMode: "unavailable");

    /// <summary>Production-like visibility: public reads only expose Published vehicles (ADR-027).</summary>
    public static VeloraApiFactory CreateWithPublicationFilter(Type testClassType) =>
        new(disableRateLimitingForTests: true, testClassType, mediaScanMode: "unavailable",
            requirePublishedForPublicReads: true);

    /// <summary>ADR-005: lower the broad-search candidate cap so the capped-total path is testable.</summary>
    public static VeloraApiFactory CreateWithCandidateCap(Type testClassType, int candidateCap) =>
        new(disableRateLimitingForTests: true, testClassType, mediaScanMode: "unavailable",
            candidateCap: candidateCap);

    /// <summary>ADR-028: run the host with the real S3 adapter against a loopback S3-compatible endpoint.</summary>
    public static VeloraApiFactory CreateWithS3Media(
        Type testClassType,
        string mediaScanMode,
        S3MediaTestSettings s3Media) =>
        new(disableRateLimitingForTests: true, testClassType, mediaScanMode, s3Media: s3Media);

    /// <summary>Redis cart adapter pointed at an unreachable endpoint to exercise the degraded fallback.</summary>
    public static VeloraApiFactory CreateWithRedisCartFallback(Type testClassType, string connectionString) =>
        new(disableRateLimitingForTests: true, testClassType, "unavailable",
            cartRedisConnectionString: connectionString);

    /// <summary>Override the host <see cref="TimeProvider"/> (step-up freshness expiry tests).</summary>
    public static VeloraApiFactory CreateWithTimeProvider(Type testClassType, TimeProvider timeProvider) =>
        new(disableRateLimitingForTests: true, testClassType, "unavailable", timeProvider: timeProvider);

    public static string BaseConnectionString =>
        Environment.GetEnvironmentVariable(ConnectionStringVariable)
        ?? "Host=localhost;Port=5432;Database=velora_test;Username=velora;Password=velora_dev";

    /// <summary>
    /// Builds a safe per test-class database name on the same PostgreSQL instance.
    /// `VELORA_TEST_DB=velora_test` + `AuthorizationApiTests` => `velora_test_authorizationapi_&lt;hash&gt;`.
    /// </summary>
    public static string ConnectionStringFor(Type testClassType)
    {
        ArgumentNullException.ThrowIfNull(testClassType);

        var baseConnectionString = BaseConnectionString;
        var databaseMatch = Regex.Match(
            baseConnectionString,
            @"(?i)(database|initial catalog|dbname)(\s*=\s*)([^;]+)");

        var baseDatabaseName = databaseMatch.Success
            ? databaseMatch.Groups[3].Value.Trim()
            : "velora_test";

        var suffix = Sanitize(testClassType.Name).ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(suffix)) suffix = "tests";

        var stableHash = Convert.ToHexString(
                SHA256.HashData(Encoding.UTF8.GetBytes(testClassType.FullName ?? testClassType.Name)))
            .Substring(0, 8)
            .ToLowerInvariant();

        var uniqueSuffix = $"{suffix}_{stableHash}";
        var maxBaseLength = Math.Max(1, 63 - uniqueSuffix.Length - 1);
        var basePrefix = Sanitize(baseDatabaseName).ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(basePrefix)) basePrefix = "velora_test";
        if (basePrefix.Length > maxBaseLength) basePrefix = basePrefix[..maxBaseLength];

        var perClassDatabase = $"{basePrefix}_{uniqueSuffix}";
        if (!perClassDatabase.Contains("test", StringComparison.OrdinalIgnoreCase))
        {
            perClassDatabase = $"test_{perClassDatabase}";
        }

        if (!databaseMatch.Success)
        {
            return baseConnectionString.TrimEnd(';') + $";Database={perClassDatabase}";
        }

        return Regex.Replace(
            baseConnectionString,
            @"(?i)(database|initial catalog|dbname)(\s*=\s*)([^;]+)",
            match => match.Groups[1].Value + match.Groups[2].Value + perClassDatabase);
    }

    /// <summary>
    /// HTTPS client with secure cookies. Production antiforgery uses CookieSecurePolicy.Always;
    /// `CreateClient()` (http://localhost) cannot issue or validate antiforgery tokens.
    /// </summary>
    public HttpClient CreateSecureClient() =>
        CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false,
            HandleCookies = true,
        });

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            var values = new Dictionary<string, string?>
            {
                ["ConnectionStrings:Catalog"] = _connectionString,
                ["ConnectionStrings:Commerce"] = _connectionString,
                ["ConnectionStrings:Inventory"] = _connectionString,
                ["ConnectionStrings:Identity"] = _connectionString,
                ["ConnectionStrings:Platform"] = _connectionString,
                ["ConnectionStrings:Content"] = _connectionString,
                // The integration host claims manually; a background relay would race the assertions.
                ["Outbox:Enabled"] = "false",
                // Deterministic email tests: the outbox is drained manually; no background SMTP.
                ["Email:Delivery:Enabled"] = "false",
                // Development-only token delivery routes for end-to-end verification tests.
                ["Identity:ExposeDevTokens"] = "true",
                // Isolated test class servers; RateLimitingTests opts out + verifies production 429.
                ["RateLimiting:DisabledForTests"] = _disableRateLimitingForTests.ToString(),
                // ADR-027: opt into production publication visibility for the dedicated test class.
                ["Catalog:Visibility:RequirePublishedForPublicReads"] = _requirePublishedForPublicReads.ToString(),
                // ADR-005: tests may lower the broad-search candidate cap to exercise the capped total.
                ["Catalog:Search:CandidateCap"] = _candidateCap?.ToString(CultureInfo.InvariantCulture),
                // B-06 uploads land in a per-class temp store, never the repo media-store.
                ["Media:StorePath"] = Path.Combine(
                    Path.GetTempPath(), "velora-media-tests", Sanitize(_testClassType.Name)),
                // I-20 private seller photos also stay out of the repo artifacts folder.
                ["Storage:SellerPhotosRoot"] = Path.Combine(
                    Path.GetTempPath(), "velora-seller-photo-tests", Sanitize(_testClassType.Name)),
                // Deterministic hosted-checkout demo adapter + webhook secret for payment tests.
                ["Payments:Provider"] = "demo-hosted",
                ["Payments:WebhookSecret"] = "velora-integration-test-webhook-secret",
                ["Payments:DepositPercent"] = "10",
                ["Payments:WebhookToleranceSeconds"] = "300",
                ["Payments:CheckoutExpiryMinutes"] = "30",
                ["Payments:DemoCheckoutBaseUrl"] = "https://checkout.demo.velora.invalid",
            };

            if (_s3Media is not null)
            {
                values["Media:Provider"] = "S3";
                values["Media:S3:Bucket"] = _s3Media.Bucket;
                values["Media:S3:Region"] = _s3Media.Region;
                values["Media:S3:ServiceUrl"] = _s3Media.ServiceUrl;
                values["Media:S3:ForcePathStyle"] = _s3Media.ForcePathStyle.ToString();
                values["Media:S3:Prefix"] = _s3Media.Prefix;
                values["Media:S3:PublicBaseUrl"] = _s3Media.PublicBaseUrl;
            }

            if (_cartRedisConnectionString is not null)
            {
                values["Cart:Provider"] = "Redis";
                values["Cart:Redis:ConnectionString"] = _cartRedisConnectionString;
                values["Cart:Redis:ConnectTimeoutMilliseconds"] = "100";
                values["Cart:Redis:TimeoutMilliseconds"] = "100";
                values["Cart:Redis:KeyPrefix"] = "velora:test:cart:";
            }

            configuration.AddInMemoryCollection(values);
        });

        // Keep the suite deterministic: registration must not depend on the public HIBP endpoint.
        // Everything else (cookies, CSRF, MFA, RBAC) still runs through the production pipeline.
        builder.ConfigureTestServices(services =>
        {
            if (_timeProvider is not null)
            {
                // Last registration wins over Identity's TryAddSingleton(TimeProvider.System).
                services.AddSingleton<TimeProvider>(_timeProvider);
            }

            services.AddSingleton<IBreachChecker, NoOpBreachChecker>();
            services.AddSingleton<IMediaScanner>(new TestMediaScanner(_mediaScanMode));
            // Email delivery is disabled, but registration/reset flows must still record what was
            // queued: a recording sender captures the queued messages without a real SMTP server.
            services.AddSingleton<RecordingEmailSender>();
            services.AddSingleton<IEmailSender>(sp => sp.GetRequiredService<RecordingEmailSender>());

            if (_s3Media is not null)
            {
                var options = new S3MediaOptions
                {
                    Bucket = _s3Media.Bucket,
                    Region = _s3Media.Region,
                    ServiceUrl = _s3Media.ServiceUrl,
                    ForcePathStyle = _s3Media.ForcePathStyle,
                    Prefix = _s3Media.Prefix,
                    PublicBaseUrl = _s3Media.PublicBaseUrl,
                };
                services.RemoveAll<IAmazonS3>();
                services.AddSingleton<IAmazonS3>(_ =>
                    S3MediaClientFactory.Create(options, new BasicAWSCredentials("test-key", "test-secret")));
            }
        });
    }

    private static string Sanitize(string value)
    {
        var builder = new StringBuilder(value.Length);
        foreach (var ch in value)
        {
            builder.Append(char.IsLetterOrDigit(ch) ? ch : '_');
        }
        return builder.ToString().Trim('_');
    }
}
