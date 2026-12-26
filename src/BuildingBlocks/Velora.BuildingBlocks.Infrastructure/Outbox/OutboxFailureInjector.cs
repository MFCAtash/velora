using Microsoft.Extensions.Configuration;
using Velora.BuildingBlocks.Application;

namespace Velora.BuildingBlocks.Infrastructure.Outbox;

/// <summary>
/// Configuration-driven failure injection for the outbox relay (F5B). Used in Development and
/// tests to prove retry/dead-letter/replay behaviour. Production startup refuses to boot with
/// injection enabled (<see cref="StartupConfigurationGuard"/>).
/// </summary>
/// <remarks>
/// Configuration keys:
/// <list type="bullet">
/// <item><c>Outbox:FailureInjection:Enabled</c> (bool, default false).</item>
/// <item><c>Outbox:FailureInjection:MessageType</c> (optional exact message type; empty = every type).</item>
/// <item><c>Outbox:FailureInjection:FailUntilAttempt</c> (default 1: fail while Attempts &lt; value).</item>
/// </list>
/// </remarks>
public sealed class ConfigurableOutboxFailureInjector(IConfiguration configuration) : IOutboxFailureInjector
{
    public bool ShouldFail(OutboxRelayItem message)
    {
        var section = configuration.GetSection("Outbox:FailureInjection");
        if (!section.GetValue<bool>("Enabled"))
        {
            return false;
        }

        var type = section["MessageType"]?.Trim();
        if (!string.IsNullOrEmpty(type) && !string.Equals(type, message.Type, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        var failUntilAttempt = Math.Max(1, section.GetValue<int?>("FailUntilAttempt") ?? 1);
        return message.Attempts < failUntilAttempt;
    }

    /// <summary>True when failure injection is explicitly enabled (used by the production startup guard).</summary>
    public static bool IsEnabled(IConfiguration configuration) =>
        configuration.GetSection("Outbox:FailureInjection").GetValue<bool>("Enabled");
}
