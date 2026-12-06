using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Testcontainers.PostgreSql;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// S4: real PostgreSQL via Testcontainers + <see cref="WebApplicationFactory{Program}"/>.
/// Applies all module migrations (Catalog→Commerce→Inventory→Identity) inside the app; per-test DB is disposable.
/// **Requires Docker.** Not executable in environments without a Docker daemon (honest). CI provides Docker.
/// </summary>
public sealed class TestcontainersPostgresFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder()
        .WithImage("postgres:17")
        .WithDatabase("velora_test")
        .WithUsername("velora")
        .WithPassword("velora_dev")
        .Build();

    public async Task InitializeAsync() => await _container.StartAsync();

    public new async Task DisposeAsync()
    {
        await _container.DisposeAsync();
        base.Dispose();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            var connection = _container.GetConnectionString();
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Catalog"] = connection,
                ["ConnectionStrings:Commerce"] = connection,
                ["ConnectionStrings:Inventory"] = connection,
                ["ConnectionStrings:Identity"] = connection,
                ["Commerce:DatabaseApplied"] = "false",
                ["Outbox:Enabled"] = "false",
            });
        });
    }
}
