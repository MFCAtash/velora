using Microsoft.Extensions.Configuration;

namespace Velora.BuildingBlocks.Infrastructure;

/// <summary>Configuration helpers for the transactional outbox relay.</summary>
public static class OutboxRelayConfiguration
{
    /// <summary>In-process <see cref="OutboxRelayHostedService"/> polling timer (default).</summary>
    public const string HostedServiceMode = "HostedService";

    /// <summary>Hangfire recurring dispatcher job backed by PostgreSQL storage.</summary>
    public const string HangfireMode = "Hangfire";

    /// <summary>
    /// The relay is opt-out: missing <c>Outbox:Enabled</c> means enabled; only an explicit
    /// <c>false</c> disables both relay modes (dedicated worker or tests claiming manually).
    /// </summary>
    public static bool IsEnabled(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        return !bool.TryParse(configuration["Outbox:Enabled"], out var enabled) || enabled;
    }

    /// <summary>Reads and validates <c>Outbox:RelayMode</c> (defaults to <c>HostedService</c>).</summary>
    public static string ReadMode(IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);

        var raw = configuration["Outbox:RelayMode"]?.Trim();
        if (string.IsNullOrEmpty(raw) || raw.Equals(HostedServiceMode, StringComparison.OrdinalIgnoreCase))
        {
            return HostedServiceMode;
        }

        if (raw.Equals(HangfireMode, StringComparison.OrdinalIgnoreCase))
        {
            return HangfireMode;
        }

        throw new InvalidOperationException(
            $"Outbox:RelayMode '{raw}' is invalid. Expected '{HostedServiceMode}' or '{HangfireMode}'.");
    }
}
