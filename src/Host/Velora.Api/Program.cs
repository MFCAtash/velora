using System.Globalization;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.FileProviders;
using Serilog;
using Serilog.Events;
using Velora.Api.Infrastructure;
using Velora.BuildingBlocks.Api;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Catalog.Api;
using Velora.Catalog.Application.Decision;
using Velora.Catalog.Application.Vehicles;
using Velora.Catalog.Infrastructure;
using Velora.Commerce.Api;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Infrastructure;
using Velora.Content.Api;
using Velora.Content.Infrastructure;
using Velora.Identity.Api;
using Velora.Identity.Api.Security;
using Velora.Identity.Infrastructure;
using Velora.Inventory.Api;
using Velora.Inventory.Infrastructure;
using Velora.Platform.Api;
using Velora.Platform.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

// Kestrel appends `Server: Kestrel` at write time, after middleware header removal, so the
// header must be disabled at the server level (security-headers gate asserts its absence).
builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);

// A single operator variable (VELORA_DB_URL, then the legacy VELORA_DB) can point every module
// at the same database — the same variable the tools/db scripts already honour. An explicit
// ConnectionStrings__<Module> environment variable always wins. This runs before module
// registration because Identity reads its connection string eagerly to choose its store.
foreach (var (key, value) in SharedConnectionString.ResolveOverrides(Environment.GetEnvironmentVariable))
{
    builder.Configuration[key] = value;
}

// Fail fast in non-development environments rather than silently running with dev defaults.
StartupConfigurationGuard.ThrowIfInvalid(builder.Configuration, builder.Environment.IsDevelopment());

// The built-in host filter has no path exemption and ALB health checks arrive with the
// target's private IP as Host. HostAllowlistMiddleware enforces the allowlist and exempts
// /health/*. The built-in filter stays inert because AllowedHosts is "*" (it must not be
// set per environment); the deployable setting is HostAllowlist:AllowedHosts.
var hostAllowlist = HostAllowlistOptions.Parse(builder.Configuration["HostAllowlist:AllowedHosts"]);
builder.Services.AddSingleton(hostAllowlist);

builder.Services.AddSerilog((_, logger) => logger
    .MinimumLevel.Information()
    .Enrich.FromLogContext()
    .Enrich.WithProperty("service", "velora-api")
    .Enrich.WithProperty("environment", builder.Environment.EnvironmentName)
    .WriteTo.Console(formatProvider: CultureInfo.InvariantCulture));

builder.Services.AddVeloraProblemDetails();
builder.Services.AddAntiforgery();
// Policies are always registered with production limits. Whether rate limiting is
// enforced — and which configuration wins — is decided after all sources (including
// integration-test overrides merged at builder.Build()) are in place:
// see the UseRateLimiter gate below. (Any test-only relaxation would never apply:
// when `RateLimiting:DisabledForTests` is true the middleware is not added at all.)
builder.Services.AddRateLimiter(o =>
{
    // Rejections return the shared RFC 9457 problem + Retry-After, not an empty 429 body (ADR-021).
    o.RejectWithVeloraProblem();
    o.AddFixedWindowLimiter("api", w => { w.PermitLimit = 200; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
    // P4: per-client rate limits for sensitive flows (one client cannot exhaust another's
    // budget). Authenticated callers are keyed by user id, anonymous callers by remote IP.
    static string ClientKey(HttpContext ctx) =>
        ctx.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value is { Length: > 0 } userId
            ? "u:" + userId
            : "ip:" + (ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown");
    static Func<HttpContext, RateLimitPartition<string>> PerClient(int permitLimit, TimeSpan window) =>
        ctx => RateLimitPartition.GetFixedWindowLimiter(
            ClientKey(ctx),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permitLimit, Window = window, QueueLimit = 0 });
    o.AddPolicy("login", PerClient(10, TimeSpan.FromMinutes(1)));
    o.AddPolicy("password", PerClient(5, TimeSpan.FromMinutes(5)));
    o.AddPolicy("mfa", PerClient(10, TimeSpan.FromMinutes(1)));
    o.AddPolicy("payment", PerClient(20, TimeSpan.FromMinutes(1)));
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            ClientKey(ctx),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 200, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddOpenApi(options => options.AddVeloraProblemSchema());
builder.Services.AddBuildingBlocksInfrastructure();
builder.Services.AddCatalogModule(builder.Configuration);
builder.Services.AddCommerceModule(builder.Configuration);
// Read-only Catalog join for Commerce listing DTOs (brandName/modelName/modelYear); overrides NullVehicleInfoLookup.
builder.Services.AddScoped<IVehicleInfoLookup, CatalogVehicleInfoLookup>();
// Public listing references for the Catalog sitemap endpoint; overrides NullPublicListingSitemapSource.
builder.Services.AddScoped<IPublicListingSitemapSource, CommerceListingSitemapSource>();
// Public Content routes (articles/offline pack) for the Catalog sitemap endpoint; overrides NullPublicRouteSitemapSource.
builder.Services.AddScoped<IPublicRouteSitemapSource, ContentRouteSitemapSource>();
// Aggregate public market pulse (Commerce listings/prices + Catalog body/fuel, k>=10); overrides NullMarketPulseDataSource.
builder.Services.AddScoped<IMarketPulseDataSource, CommerceMarketPulseDataSource>();
builder.Services.AddInventoryModule(builder.Configuration);
builder.Services.AddPlatformModule(builder.Configuration);
builder.Services.AddContentModule(builder.Configuration);
builder.Services.AddIdentityModule(builder.Configuration, secureCookies: !builder.Environment.IsDevelopment());
builder.Services.AddHealthChecks();
builder.Services.AddVeloraObservability(builder.Configuration, builder.Environment);

builder.Services.AddCors(options => options.AddPolicy("spa", policy => policy
    .WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
    .AllowAnyHeader()
    .AllowAnyMethod()
    .AllowCredentials()));

var app = builder.Build();

app.UseExceptionHandler(handler => handler.Run(async context =>
{
    var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    var isDevelopment = app.Environment.IsDevelopment();

    // Permission denials are expected and must not be rendered as a 500 with a stack trace.
    if (exception is ForbiddenAccessException)
    {
        await Results.Problem(VeloraProblems.Build(
                StatusCodes.Status403Forbidden,
                "auth.forbidden",
                "You do not have permission to perform this action.",
                exposeInternalDetail: false))
            .ExecuteAsync(context);
        return;
    }

    // Optimistic concurrency races surface as 409 (F5B): a stale writer never overwrites silently.
    if (exception is Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException)
    {
        await Results.Problem(VeloraProblems.Build(
                StatusCodes.Status409Conflict,
                "concurrency.conflict",
                "The resource was modified by another writer. Reload it and retry.",
                exposeInternalDetail: false))
            .ExecuteAsync(context);
        return;
    }

    // Internal detail (including the exception text) is disclosed in development only.
    await Results.Problem(VeloraProblems.Build(
            StatusCodes.Status500InternalServerError,
            "server.unhandled",
            isDevelopment ? exception?.ToString() : null,
            exposeInternalDetail: isDevelopment))
        .ExecuteAsync(context);
}));

// Empty 404/405 responses (unknown routes, wrong verb) still honour the RFC 9457 contract
// via the registered ProblemDetails service instead of returning a bodyless status line.
app.UseStatusCodePages();

app.UseVeloraCorrelationId();
app.UseVeloraSecurityHeaders();
app.UseVeloraHostAllowlist();
app.UseRouting();
if (!(builder.Configuration.GetValue<bool>("RateLimiting:DisabledForTests") && app.Environment.IsDevelopment()))
{
    app.UseRateLimiter();
}
app.UseSerilogRequestLogging(options =>
{
    options.EnrichDiagnosticContext = (diagnosticContext, httpContext) =>
    {
        diagnosticContext.Set("CorrelationId", httpContext.TraceIdentifier);
        diagnosticContext.Set("RequestHost", httpContext.Request.Host.Value);
        diagnosticContext.Set("RequestScheme", httpContext.Request.Scheme);
    };
    // Health probes are noisy at Information and carry no diagnostic value in the request log.
    options.GetLevel = (httpContext, _, exception) =>
        exception is not null
            ? LogEventLevel.Error
            : httpContext.Request.Path.StartsWithSegments("/health")
                ? LogEventLevel.Verbose
                : LogEventLevel.Information;
});
app.UseVeloraLocalization();
app.UseCors("spa");
app.UseVeloraIdentityAuth();
// Antiforgery must run after authentication so the request token is validated against the
// authenticated principal (the token embeds the username).
app.UseAntiforgery();
// ASP.NET Core minimal APIs only reject invalid antiforgery automatically for form posts;
// this enforces the same protection for JSON and all unsafe verbs on marked endpoints.
app.UseVeloraAntiforgeryValidation();
// Idempotency runs after authorization/CSRF so a rejected request never reserves a key (ADR-022).
app.UseVeloraIdempotency();

// Local media backend: serve processed derivatives only; quarantine stays private (B-06).
// The S3 backend serves processed files through CloudFront and serves no local media path.
if (!MediaStorage.UsesS3(builder.Configuration))
{
    var processedMediaPath = MediaStorePath.ProcessedPath(builder.Configuration);
    Directory.CreateDirectory(processedMediaPath);
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(processedMediaPath),
        RequestPath = "/media/processed",
    });
}

// OpenAPI available in all environments (offline export possible without a DB).
app.MapOpenApi();

app.MapGet("/", () => Results.Ok(new { service = "velora-api", status = "ok" }))
    .ExcludeFromDescription();

// Liveness: process is up, no dependencies (safe for container restarts).
app.MapHealthChecks("/health/live", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = _ => false
});

// Readiness: database + outbox backlog (tagged "ready"), rendered as JSON.
app.MapHealthChecks("/health/ready", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready"),
    ResponseWriter = HealthResponseWriter.WriteAsync
});

app.MapCatalogEndpoints();
app.MapCommerceEndpoints();
app.MapInventoryEndpoints();
app.MapPlatformEndpoints();
app.MapContentEndpoints();
app.MapIdentityEndpoints(app.Environment, builder.Configuration);

var openApiOnly = builder.Configuration.GetValue<bool>("Velora:OpenApiOnly");
var seedOnly = builder.Configuration.GetValue<bool>("Velora:SeedOnly");

if (seedOnly)
{
    // Migration job path: `dotnet ef` already applied the schema, so seed reference data only
    // and exit without binding a port. `applyMigrations: false` keeps the job from mutating
    // schema outside the reviewed migration step.
    await app.Services.InitializeCatalogAsync(applyMigrations: false);
    await app.Services.InitializeCommerceAsync(applyMigrations: false, builder.Configuration);
    await app.Services.InitializePlatformAsync(applyMigrations: false, builder.Configuration);
    await app.Services.InitializeContentAsync(applyMigrations: false);
    return;
}

if (app.Environment.IsDevelopment() && !openApiOnly)
{
    // A local portable cluster can still be starting (57P03) when the API boots; wait it out
    // instead of crashing. Migrations and the reference-data seed are idempotent, so retrying
    // the whole batch is safe.
    await StartupDatabaseRetry.RunAsync(
        async cancellationToken =>
        {
            await app.Services.InitializeCatalogAsync(applyMigrations: true, cancellationToken);
            await app.Services.InitializeCommerceAsync(applyMigrations: true, builder.Configuration, cancellationToken);
            await app.Services.InitializeInventoryAsync(applyMigrations: true, cancellationToken);
            await app.Services.InitializePlatformAsync(applyMigrations: true, builder.Configuration, cancellationToken);
            await app.Services.InitializeContentAsync(applyMigrations: true, cancellationToken);
            await app.Services.InitializeIdentityAsync(applyMigrations: true, cancellationToken);
        },
        app.Logger);
}

await app.RunAsync();

/// <summary>Entry point marker used by integration tests.</summary>
public partial class Program;
