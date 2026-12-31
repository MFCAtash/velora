using System.Diagnostics;
using System.Reflection;
using Velora.IntegrationTests.Infrastructure;
using Xunit.Sdk;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// Resets and reseeds a disposable per-test-class PostgreSQL database before each database test.
/// Never touches production.
/// </summary>
public sealed class DatabaseResetAttribute : BeforeAfterTestAttribute
{
    public override void Before(MethodInfo methodUnderTest)
    {
        var baseConnectionString = Environment.GetEnvironmentVariable(VeloraApiFactory.ConnectionStringVariable);
        if (string.IsNullOrWhiteSpace(baseConnectionString)) return;   // DatabaseFact will skip.

        if (baseConnectionString.Contains("prod", StringComparison.OrdinalIgnoreCase)
            || baseConnectionString.Contains("production", StringComparison.OrdinalIgnoreCase)
            || baseConnectionString.Contains("staging", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Refusing test reset on a production-looking database.");
        }

        if (!baseConnectionString.Contains("test", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Refusing test reset: connection string must target a test database.");
        }

        var testClassType = methodUnderTest.DeclaringType ?? typeof(DatabaseResetAttribute);
        var connectionString = VeloraApiFactory.ConnectionStringFor(testClassType);

        var repoRoot = FindRepoRoot();
        var script = Path.Combine(repoRoot, "tools", "db", "reset-test-db.ps1");
        if (!File.Exists(script)) throw new FileNotFoundException("reset-test-db.ps1 not found.", script);

        var psi = new ProcessStartInfo
        {
            FileName = OperatingSystem.IsWindows() ? "powershell" : "pwsh",
            WorkingDirectory = repoRoot,
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true,
        };
        psi.ArgumentList.Add("-NoProfile");
        if (OperatingSystem.IsWindows())
        {
            psi.ArgumentList.Add("-ExecutionPolicy");
            psi.ArgumentList.Add("Bypass");
        }
        psi.ArgumentList.Add("-File");
        psi.ArgumentList.Add(script);
        psi.ArgumentList.Add("-ConnectionString");
        psi.ArgumentList.Add(connectionString);
        psi.ArgumentList.Add("-RepoRoot");
        psi.ArgumentList.Add(repoRoot);
        psi.ArgumentList.Add("-Seed");
        psi.ArgumentList.Add("-CreateIfNotExists");
        psi.ArgumentList.Add("-UseTemplate");

        using var process = Process.Start(psi) ?? throw new InvalidOperationException("Could not start test reset.");
        var stdout = process.StandardOutput.ReadToEndAsync();
        var stderr = process.StandardError.ReadToEndAsync();
        process.WaitForExit();
        var output = stdout.GetAwaiter().GetResult();
        var error = stderr.GetAwaiter().GetResult();

        if (process.ExitCode != 0)
        {
            throw new InvalidOperationException(
                $"reset-test-db failed ({process.ExitCode}) for test {methodUnderTest.Name}.{Environment.NewLine}{output}{Environment.NewLine}{error}");
        }

        // Resetting drops and recreates the database `WITH (FORCE)`, which terminates server-side
        // sessions still sitting in this process's Npgsql pool. Drop the stale idle connections so
        // the next test does not reuse a socket the server has already closed.
        Npgsql.NpgsqlConnection.ClearAllPools();
    }

    private static string FindRepoRoot()
    {
        var directory = new DirectoryInfo(Directory.GetCurrentDirectory());
        while (directory is not null)
        {
            if (File.Exists(Path.Combine(directory.FullName, "Velora.slnx"))) return directory.FullName;
            directory = directory.Parent;
        }

        return Directory.GetCurrentDirectory();
    }
}
