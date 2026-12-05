namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// A <see cref="FactAttribute"/> that is skipped when no test database is configured,
/// so the default unit-test run stays green without Docker.
/// </summary>
public sealed class DatabaseFactAttribute : FactAttribute
{
    public DatabaseFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(VeloraApiFactory.ConnectionStringVariable)))
        {
            Skip = $"Set {VeloraApiFactory.ConnectionStringVariable} to run database-backed tests.";
        }
    }
}

/// <summary>
/// A <see cref="TheoryAttribute"/> that is skipped when no test database is configured.
/// </summary>
public sealed class DatabaseTheoryAttribute : TheoryAttribute
{
    public DatabaseTheoryAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(VeloraApiFactory.ConnectionStringVariable)))
        {
            Skip = $"Set {VeloraApiFactory.ConnectionStringVariable} to run database-backed tests.";
        }
    }
}
