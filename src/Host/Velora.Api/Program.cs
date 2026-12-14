using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Serilog;
using Serilog.Events;
using Velora.Api.Infrastructure;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Catalog.Api;
using Velora.Catalog.Infrastructure;
using Velora.Commerce.Api;
using Velora.Commerce.Application.Listings;
using Velora.Commerce.Infrastructure;
using Velora.Identity.Api;
using Velora.Identity.Api.Security;
using Velora.Identity.Infrastructure;
using Velora.Inventory.Api;
using Velora.Inventory.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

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

builder.Services.AddSerilog((_, logger) => logger
    .MinimumLevel.Information()
    .Enrich.FromLogContext()
    .Enrich.WithProperty("service", "velora-api")
    .Enrich.WithProperty("environment", builder.Environment.EnvironmentName)
    .WriteTo.Console(formatProvider: CultureInfo.InvariantCulture));

builder.Services.AddProblemDetails();
builder.Services.AddAntiforgery();
// Policies are always registered with production limits. Whether rate limiting is
// enforced — and which configuration wins — is decided after all sources (including
// integration-test overrides merged at builder.Build()) are in place:
// see the UseRateLimiter gate below. (Any test-only relaxation would never apply:
// when `RateLimiting:DisabledForTests` is true the middleware is not added at all.)
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddFixedWindowLimiter("api", w => { w.PermitLimit = 200; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
    // P4: per-route rate limits for sensitive flows.
    o.AddFixedWindowLimiter("login", w => { w.PermitLimit = 10; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
    o.AddFixedWindowLimiter("password", w => { w.PermitLimit = 5; w.Window = TimeSpan.FromMinutes(5); w.QueueLimit = 0; });
    o.AddFixedWindowLimiter("mfa", w => { w.PermitLimit = 10; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
    o.AddFixedWindowLimiter("payment", w => { w.PermitLimit = 20; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 200, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddOpenApi();
builder.Services.AddBuildingBlocksInfrastructure();
builder.Services.AddCatalogModule(builder.Configuration);
builder.Services.AddCommerceModule(builder.Configuration);
// Read-only Catalog join for Commerce listing DTOs (brandName/modelName/modelYear); overrides NullVehicleInfoLookup.
builder.Services.AddScoped<IVehicleInfoLookup, CatalogVehicleInfoLookup>();
builder.Services.AddInventoryModule(builder.Configuration);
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

    // Permission denials are expected and must not be rendered as a 500 with a stack trace.
    if (exception is ForbiddenAccessException)
    {
        await Results.Problem(
                title: "Forbidden",
                detail: "You do not have permission to perform this action.",
                statusCode: StatusCodes.Status403Forbidden,
                type: "https://velora.example/problems/forbidden",
                extensions: new Dictionary<string, object?> { ["traceId"] = context.TraceIdentifier })
            .ExecuteAsync(context);
        return;
    }

    var isDevelopment = app.Environment.IsDevelopment();

    await Results.Problem(
            title: "Unhandled error",
            detail: isDevelopment ? exception?.ToString() : "An unexpected error occurred.",
            statusCode: StatusCodes.Status500InternalServerError,
            type: "https://velora.example/problems/unhandled",
            extensions: new Dictionary<string, object?> { ["traceId"] = context.TraceIdentifier })
        .ExecuteAsync(context);
}));

app.UseVeloraCorrelationId();
app.UseVeloraSecurityHeaders();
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
            await app.Services.InitializeIdentityAsync(applyMigrations: true, cancellationToken);
        },
        app.Logger);
}

await app.RunAsync();

/// <summary>Entry point marker used by integration tests.</summary>
public partial class Program;
