using Hangfire;
using Hangfire.PostgreSql;
using HealthChecks.Hangfire;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Wires Hangfire (PostgreSQL storage) for the outbox relay: one isolated server queue, the
/// recurring dispatcher job and the readiness health check. No dashboard is mapped.
/// </summary>
internal static class OutboxHangfireRegistration
{
    public static IServiceCollection AddOutboxHangfire(
        this IServiceCollection services,
        IConfiguration configuration,
        Func<string>? connectionStringFactory)
    {
        var options = OutboxHangfireOptions.FromConfiguration(configuration);
        services.AddSingleton(options);

        services.AddHangfire((provider, globalConfiguration) =>
        {
            var connectionString = connectionStringFactory?.Invoke()
                ?? provider.GetService<IConfiguration>()?.GetConnectionString("Catalog");
            if (string.IsNullOrWhiteSpace(connectionString))
            {
                throw new InvalidOperationException(
                    "ConnectionStrings:Catalog (or the Catalog connection string factory) is required when Outbox:RelayMode=Hangfire.");
            }

            var storageOptions = new PostgreSqlStorageOptions
            {
                SchemaName = options.SchemaName,
                PrepareSchemaIfNecessary = true,
                QueuePollInterval = TimeSpan.FromSeconds(1),
            };
            globalConfiguration.UsePostgreSqlStorage(
                bootstrap => bootstrap.UseNpgsqlConnection(connectionString),
                storageOptions);
        });

        services.AddHangfireServer(serverOptions =>
        {
            serverOptions.WorkerCount = options.WorkerCount;
            serverOptions.Queues = [options.QueueName];
            serverOptions.SchedulePollingInterval = TimeSpan.FromSeconds(5);
        });

        services.AddHostedService<OutboxHangfireJobRegistrar>();

        services.AddHealthChecks()
            .AddHangfire(
                hangfire => hangfire.MinimumAvailableServers = 1,
                name: "hangfire",
                failureStatus: HealthStatus.Unhealthy,
                tags: ["ready", "hangfire"]);

        return services;
    }
}
