using Velora.Identity.Application;

namespace Velora.Identity.Infrastructure;

/// <summary>Offline-safe breach checker. Production uses HIBP k-anonymity (§34.4); no password leaves.</summary>
public sealed class NoOpBreachChecker : IBreachChecker
{
    public Task<bool> IsPwnedAsync(string password, CancellationToken cancellationToken = default) => Task.FromResult(false);
}
