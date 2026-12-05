using System.Globalization;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;
using Velora.BuildingBlocks.Application;

namespace Velora.Api.Infrastructure;

/// <summary>Writes a compact, PII-free JSON health report.</summary>
public static class HealthResponseWriter
{
    public static async Task WriteAsync(HttpContext context, HealthReport report)
    {
        var includeDetails = context.RequestServices
            .GetService<IWebHostEnvironment>()?.IsDevelopment() ?? false;

        await context.Response.WriteAsJsonAsync(new
        {
            status = report.Status.ToString(),
            totalDurationMs = Math.Round(report.TotalDuration.TotalMilliseconds, 1),
            checks = report.Entries.Select(entry => new
            {
                name = entry.Key,
                status = entry.Value.Status.ToString(),
                durationMs = Math.Round(entry.Value.Duration.TotalMilliseconds, 1),
                description = includeDetails ? entry.Value.Description : null,
                data = includeDetails ? entry.Value.Data : null
            })
        }).ConfigureAwait(false);
    }
}

/// <summary>
/// OpenTelemetry wiring (traces + metrics + OTLP). Disabled unless <c>Otel:Enabled</c> is true and
/// an endpoint is configured, so local/test runs stay dependency-free. No PII is emitted.
/// </summary>
public static class Observability
{
    public static IServiceCollection AddVeloraObservability(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        var enabled = bool.TryParse(configuration["Otel:Enabled"], out var parsed) && parsed;
        var endpoint = configuration["Otel:Endpoint"];
        if (!enabled || string.IsNullOrWhiteSpace(endpoint) || !Uri.TryCreate(endpoint, UriKind.Absolute, out var otlpUri))
        {
            return services;
        }

        var serviceName = configuration["Otel:ServiceName"] ?? "velora-api";
        var ratio = double.TryParse(
            configuration["Otel:SamplingRatio"],
            NumberStyles.Float,
            CultureInfo.InvariantCulture,
            out var parsedRatio)
            ? Math.Clamp(parsedRatio, 0d, 1d)
            : 1d;

        var version = typeof(Observability).Assembly.GetName().Version?.ToString() ?? "0.0.0";

        services.AddOpenTelemetry()
            .ConfigureResource(resource => resource
                .AddService(serviceName, serviceVersion: version)
                .AddAttributes(new[]
                {
                    new KeyValuePair<string, object>("deployment.environment", environment.EnvironmentName)
                }))
            .WithTracing(tracing => tracing
                .AddSource(VeloraDiagnostics.Name)
                .AddAspNetCoreInstrumentation(options =>
                {
                    options.RecordException = true;
                    options.Filter = httpContext => !httpContext.Request.Path.StartsWithSegments("/health");
                })
                .AddHttpClientInstrumentation(options => options.RecordException = true)
                .SetSampler(new ParentBasedSampler(new TraceIdRatioBasedSampler(ratio)))
                .AddOtlpExporter(options => options.Endpoint = otlpUri))
            .WithMetrics(metrics => metrics
                .AddMeter(VeloraDiagnostics.Name)
                .AddAspNetCoreInstrumentation()
                .AddHttpClientInstrumentation()
                .AddRuntimeInstrumentation()
                .AddOtlpExporter(options => options.Endpoint = otlpUri));

        return services;
    }
}
