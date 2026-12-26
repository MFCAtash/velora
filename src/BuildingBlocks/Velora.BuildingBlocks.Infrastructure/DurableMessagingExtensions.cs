using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Velora.BuildingBlocks.Application;
using Velora.BuildingBlocks.Infrastructure.HealthChecks;
using Velora.BuildingBlocks.Infrastructure.Inbox;
using Velora.BuildingBlocks.Infrastructure.Outbox;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>
/// Registers the durable messaging stack (ADR-017) for a module DbContext:
/// PostgreSQL outbox relay (lease + SKIP LOCKED), durable inbox, and the relay health check.
/// The relay runs as an in-process timer by default or as a Hangfire recurring dispatcher when
/// <c>Outbox:RelayMode=Hangfire</c>; <c>Outbox:Enabled=false</c> disables both modes.
/// </summary>
public static class DurableMessagingExtensions
{
    public static IServiceCollection AddDurableMessaging<TContext>(
        this IServiceCollection services,
        IConfiguration configuration,
        Func<string>? connectionStringFactory = null)
        where TContext : DbContext, IOutboxDbContext, IInboxDbContext
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var configured = configuration.GetSection("Outbox").Get<OutboxProcessorOptions>()
            ?? new OutboxProcessorOptions();
        var outboxOptions = configured with
        {
            BatchSize = Math.Clamp(configured.BatchSize, 1, 1000),
            MaxAttempts = Math.Max(1, configured.MaxAttempts),
            BaseRetryDelay = Positive(configured.BaseRetryDelay, TimeSpan.FromSeconds(5)),
            MaxRetryDelay = Positive(configured.MaxRetryDelay, TimeSpan.FromMinutes(15)),
            LeaseDuration = Positive(configured.LeaseDuration, TimeSpan.FromMinutes(2)),
            PollInterval = Positive(configured.PollInterval, TimeSpan.FromSeconds(5)),
        };
        var healthOptions = configuration.GetSection("Outbox:Health").Get<OutboxHealthOptions>()
            ?? new OutboxHealthOptions();

        services.AddSingleton(outboxOptions);
        services.AddSingleton(healthOptions);

        services.AddScoped<IOutboxRelaySource, EfOutboxRelaySource<TContext>>();
        services.AddScoped<IInboxStore, EfInboxStore<TContext>>();
        services.AddScoped<InboxConsumer>();
        services.AddSingleton<OutboxRelayRunner>();
        // Staff outbox operations + retention (F5B). TryAdd keeps a module-provided store (if any) first.
        services.TryAddScoped<IOutboxAdminStore, EfOutboxAdminStore<TContext>>();
        services.TryAddSingleton<IOutboxFailureInjector>(provider =>
            ConfigurableOutboxFailureInjector.IsEnabled(provider.GetRequiredService<IConfiguration>())
                ? new ConfigurableOutboxFailureInjector(provider.GetRequiredService<IConfiguration>())
                : new NullOutboxFailureInjector());
        services.AddHostedService<OutboxRetentionHostedService>();

        // The relay can be disabled when it runs as a dedicated worker (or in tests that claim manually).
        // Exactly one relay mode is registered: HostedService (default) or the Hangfire adapter.
        var relayMode = OutboxRelayConfiguration.ReadMode(configuration);
        if (OutboxRelayConfiguration.IsEnabled(configuration))
        {
            if (relayMode == OutboxRelayConfiguration.HangfireMode)
            {
                services.AddOutboxHangfire(configuration, connectionStringFactory);
            }
            else
            {
                services.AddHostedService<OutboxRelayHostedService>();
            }
        }

        services.AddHealthChecks()
            .AddCheck<OutboxHealthCheck<TContext>>(
                "outbox",
                failureStatus: HealthStatus.Unhealthy,
                tags: ["ready", "outbox"]);

        return services;
    }

    private static TimeSpan Positive(TimeSpan value, TimeSpan fallback)
        => value > TimeSpan.Zero ? value : fallback;
}
