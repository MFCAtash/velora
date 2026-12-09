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
if (builder.Configuration.GetValue<bool>("RateLimiting:DisabledForTests") && builder.Environment.IsDevelopment())
{
    // Explicitly injected by integration tests; production keeps the strict policy below.
    // `RateLimitingTests` uses a separate server with test hook disabled to verify `429`.
    builder.Services.AddRateLimiter(o =>
    {
        o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        foreach (var policy in new[] { "api", "login", "password", "mfa", "payment" })
        {
            o.AddFixedWindowLimiter(policy, w => { w.PermitLimit = 10_000; w.Window = TimeSpan.FromMinutes(5); w.QueueLimit = 0; });
        }
    });
}
else
{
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
}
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
    await app.Services.InitializeCatalogAsync(applyMigrations: true);
    await app.Services.InitializeCommerceAsync(applyMigrations: true, builder.Configuration);
    await app.Services.InitializeInventoryAsync(applyMigrations: true);
    await app.Services.InitializeIdentityAsync(applyMigrations: true);
}

await app.RunAsync();

/// <summary>Entry point marker used by integration tests.</summary>
public partial class Program;
