namespace Velora.IntegrationTests.Infrastructure;

/// <summary>Controllable <see cref="TimeProvider"/> for step-up freshness tests.</summary>
public sealed class MutableTimeProvider(DateTimeOffset initial) : TimeProvider
{
    private DateTimeOffset _utcNow = initial;

    public override DateTimeOffset GetUtcNow() => _utcNow;

    public void Advance(TimeSpan by) => _utcNow = _utcNow.Add(by);
}
