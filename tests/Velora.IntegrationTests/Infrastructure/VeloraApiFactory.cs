using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace Velora.IntegrationTests.Infrastructure;

/// <summary>
/// Boots the real host against a disposable PostgreSQL database.
/// Tests are skipped unless <c>VELORA_TEST_DB</c> is set (CI and local compose provide it).
/// </summary>
public sealed class VeloraApiFactory : WebApplicationFactory<Program>
{
    public const string ConnectionStringVariable = "VELORA_TEST_DB";

    public static string ConnectionString =>
        Environment.GetEnvironmentVariable(ConnectionStringVariable)
        ?? "Host=localhost;Port=5432;Database=velora_test;Username=velora;Password=velora_dev";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.ConfigureAppConfiguration((_, configuration) =>
        {
            configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Catalog"] = ConnectionString,
                ["ConnectionStrings:Commerce"] = ConnectionString,
                ["ConnectionStrings:Inventory"] = ConnectionString,
                ["ConnectionStrings:Identity"] = ConnectionString,
                // The integration host claims manually; a background relay would race the assertions.
                ["Outbox:Enabled"] = "false"
            });
        });
    }
}
