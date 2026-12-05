using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Serilog;
using Velora.Api.Infrastructure;
using Velora.BuildingBlocks.Infrastructure;
using Velora.Catalog.Api;
using Velora.Catalog.Infrastructure;
using Velora.Identity.Api;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSerilog((_, logger) => logger
    .MinimumLevel.Information()
    .Enrich.FromLogContext()
    .WriteTo.Console(formatProvider: CultureInfo.InvariantCulture));

builder.Services.AddProblemDetails();
builder.Services.AddAntiforgery();
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddFixedWindowLimiter("api", w => { w.PermitLimit = 200; w.Window = TimeSpan.FromMinutes(1); w.QueueLimit = 0; });
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 200, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddOpenApi();
builder.Services.AddBuildingBlocksInfrastructure();
builder.Services.AddCatalogModule(builder.Configuration);
builder.Services.AddIdentityModule();
builder.Services.AddHealthChecks();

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
app.UseRateLimiter();
app.UseAntiforgery();
app.UseSerilogRequestLogging();
app.UseVeloraLocalization();
app.UseCors("spa");

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.MapGet("/", () => Results.Ok(new { service = "velora-api", status = "ok" }))
    .ExcludeFromDescription();

app.MapHealthChecks("/health/live", new Microsoft.AspNetCore.Diagnostics.HealthChecks.HealthCheckOptions
{
    Predicate = _ => false
});

app.MapHealthChecks("/health/ready");

app.MapCatalogEndpoints();
app.MapIdentityEndpoints();

if (app.Environment.IsDevelopment())
{
    await app.Services.InitializeCatalogAsync(applyMigrations: true);
}

await app.RunAsync();

/// <summary>Entry point marker used by integration tests.</summary>
public partial class Program;
